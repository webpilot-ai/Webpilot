import {Storage} from '@plasmohq/storage'
import Anthropic from '@anthropic-ai/sdk'

import {getEncoding} from 'js-tiktoken'

import {OPENAI_BASE_URL, API_PATH, WEBPILOT_OPENAI, API_ORIGINS} from '@/config'
import {GOOGLE_CREDENTIAL} from '@/apiConfig'
import {PROVIDERS} from '@/providers'

// function getTokensNum(messages) {
//   const encoding = getEncoding('cl100k_base')
//   let num = 0
//   messages.forEach(message => {
//     num += 4
//     for (const [key, value] of Object.entries(message)) {
//       num += encoding.encode(value).length
//       if (key === 'name') {
//         num -= 1
//       }
//     }
//   })
//   num += 2

//   return num
// }

// refrence to https://platform.openai.com/docs/guides/gpt/managing-tokens
function getNewCutMessages(messages) {
  const encoding = getEncoding('cl100k_base')
  // 16k * 3/4
  const maxRequestTokens = 3200
  const newMessages = [{...messages[0], content: ''}, {...messages[1]}]
  let remainNum = maxRequestTokens - 2

  newMessages.forEach(message => {
    remainNum -= 4
    for (const [value] of Object.entries(message)) {
      remainNum -= encoding.encode(value).length
    }
  })

  if (remainNum < 0) {
    remainNum = 0
  }

  const {content} = messages[0]
  const contentToken = encoding.encode(content, 'all')
  const newContentToken = contentToken.slice(0, remainNum)
  const newContent = encoding.decode(newContentToken)
  newMessages[0].content = newContent

  if (messages[2]) newMessages.push({...messages[2]})
  if (messages[3]) newMessages.push({...messages[3]})

  return newMessages
}

let prevAbortController = null

const startRequest = () => {
  const abortController = new AbortController()
  if (prevAbortController) prevAbortController.abort()
  prevAbortController = abortController
  return abortController
}

/**
 * Turn the extension's prompt (which uses a leading assistant instruction and
 * a `function` role for page content) into a system prompt plus a
 * user/assistant conversation that starts with a user turn.
 */
function toChat(messages) {
  const system = []
  const chat = []

  messages.forEach(({role, content}) => {
    if (role === 'function') {
      if (content) system.push(`Content of the webpage the user is viewing:\n\n${content}`)
    } else if (role === 'assistant' && chat.length === 0) {
      system.push(content)
    } else {
      chat.push({role, content})
    }
  })

  return {system: system.join('\n\n'), messages: chat}
}

/** Shape provider errors like a failed fetch so callers handle every API the same way */
const toResponseError = (status, message) => ({
  response: {status, data: {error: {message}}},
})

async function askOpenAICompatible({provider, authKey, model, message, signal}) {
  const {system, messages} = toChat(message)

  const response = await fetch(`${provider.baseURL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authKey}`,
    },
    body: JSON.stringify({
      model,
      messages: system ? [{role: 'system', content: system}, ...messages] : messages,
      stream: true,
    }),
    signal,
  })

  if (!response.ok) {
    let data = null
    try {
      data = await response.json()
    } catch (e) {}
    // Gemini wraps errors in an array
    if (Array.isArray(data)) data = data[0]
    const errorMessage =
      data?.error?.message ||
      // xAI returns the error as a string
      (typeof data?.error === 'string' && data.error) ||
      data?.message ||
      // Mistral uses {detail}
      data?.detail ||
      response.statusText ||
      `HTTP ${response.status}`
    // eslint-disable-next-line prefer-promise-reject-errors
    return Promise.reject(toResponseError(response.status, `${provider.name}: ${errorMessage}`))
  }

  const streamReader = response.body.getReader()
  return {parse: onUpdate => parseStream(streamReader, onUpdate)}
}

async function askClaude({provider, authKey, model, message, signal}) {
  const {system, messages} = toChat(message)
  const client = new Anthropic({apiKey: authKey, dangerouslyAllowBrowser: true})

  const stream = client.messages.stream(
    {
      model,
      max_tokens: 64000,
      ...(system ? {system} : {}),
      messages,
    },
    {signal}
  )

  try {
    // Resolves once the API accepts the request, so bad keys or models fail here
    await stream.withResponse()
  } catch (error) {
    // Superseded by a newer request; callers ignore aborts
    if (error instanceof Anthropic.APIUserAbortError)
      throw new DOMException('aborted', 'AbortError')
    if (error instanceof Anthropic.APIError) {
      // eslint-disable-next-line prefer-promise-reject-errors
      return Promise.reject(
        toResponseError(
          error.status,
          `${provider.name}: ${error.error?.error?.message || error.message}`
        )
      )
    }
    throw error
  }

  return {
    parse: async onUpdate => {
      let text = ''
      stream.on('text', (_delta, snapshot) => {
        text = snapshot
        onUpdate({done: false, text})
      })
      try {
        const finalMessage = await stream.finalMessage()
        if (finalMessage.stop_reason === 'refusal') {
          text = `${text}\n\n(${provider.name} declined to answer this request.)`
        }
      } catch (e) {}
      return onUpdate({done: true, text})
    },
  }
}

/**
 * Ask a provider from PROVIDERS. Resolves to `{parse(onUpdate)}` once the request
 * is accepted; rejects with `{response: {status, data}}` like askOpenAI.
 */
export async function askProvider({providerId, authKey, model, message}) {
  const provider = PROVIDERS[providerId]
  if (!provider) throw new Error(`Unknown provider: ${providerId}`)

  const {signal} = startRequest()
  const ask = provider.protocol === 'anthropic' ? askClaude : askOpenAICompatible
  return ask({provider, authKey, model, message, signal})
}

/** List model IDs a provider offers for this key (used by the options page). */
export async function listProviderModels({providerId, authKey}) {
  const provider = PROVIDERS[providerId]
  if (!provider || !authKey) return []

  if (provider.protocol === 'anthropic') {
    const client = new Anthropic({apiKey: authKey, dangerouslyAllowBrowser: true})
    const ids = []
    for await (const model of client.models.list()) ids.push(model.id)
    return ids
  }

  const response = await fetch(`${provider.baseURL}/models`, {
    headers: {Authorization: `Bearer ${authKey}`},
  })
  if (!response.ok) return []
  const data = await response.json()
  const models = Array.isArray(data) ? data : data?.data || []
  // Gemini returns ids like "models/gemini-..."
  return models.map(model => String(model.id || '').replace(/^models\//, '')).filter(Boolean)
}

export async function askOpenAI({authKey, model, message, baseURL = null, apiOrigin} = {}) {
  // abort control
  const abortController = startRequest()

  if (!model) return Promise.resolve()

  // Reassemble model and process long content request
  const requestModel = {...model}
  requestModel.messages =
    requestModel.model === 'gpt-4o-mini' ? getNewCutMessages(message) : message
  requestModel.stream = true

  // Assemble url
  let prefixURL = baseURL || OPENAI_BASE_URL

  if (prefixURL.endsWith('/')) {
    prefixURL = prefixURL.substring(0, prefixURL.length - 1)
  }
  const url = apiOrigin === API_ORIGINS.AZURE ? prefixURL : `${prefixURL}${API_PATH}`

  const storage = new Storage()
  const webpilotKey = await storage.get(GOOGLE_CREDENTIAL)

  const key = authKey === WEBPILOT_OPENAI.AUTH_KEY ? webpilotKey : authKey

  // const error = new Error()
  // error.response = {status: 402}
  // throw error
  // return

  const headers =
    apiOrigin === API_ORIGINS.AZURE
      ? {
          'Content-Type': 'application/json',
          'api-key': key,
        }
      : {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        }

  return fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(requestModel),
    signal: abortController.signal,
  }).then(async response => {
    const streamReader = response.body.getReader()
    streamReader.abortController = abortController

    if (!response.ok) {
      const decoder = new TextDecoder()
      const {value} = await streamReader.read()
      const text = decoder.decode(value, {stream: true})

      try {
        response.data = JSON.parse(text)
      } catch (e) {}

      // eslint-disable-next-line prefer-promise-reject-errors
      return Promise.reject({response})
    }

    return streamReader
  })
}

export async function parseStream(streamReader, onUpdate) {
  const decoder = new TextDecoder()
  let text = ''

  while (true) {
    let done = false
    let value = ''
    try {
      // eslint-disable-next-line
      const stream = await streamReader.read()
      done = stream.done
      value = stream.value
    } catch (e) {
      return onUpdate({done, text})
    }

    if (done) return onUpdate({done, text})

    const chunk = decoder.decode(value, {stream: true})
    const dataStrList = chunk.split('\n').filter(line => line !== '' && line !== '[DONE]')

    // eslint-disable-next-line
    dataStrList.forEach(dataStr => {
      const dataJson = dataStr.replace(/^data:/, '').trim()
      try {
        const data = JSON.parse(dataJson)
        const content = data?.choices[0]?.delta?.content
        if (!content) return

        text += content

        onUpdate({done, text})
      } catch (e) {}
    })
  }
}
