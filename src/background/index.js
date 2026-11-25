import {Storage} from '@plasmohq/storage'

import {MESSAGING_EVENT, WEBPILOT_CONFIG_STORAGE_KEY} from '@/config'

/** Open init page after install */
chrome.runtime.onInstalled.addListener(event => {
  // const signURL = 'http://localhost/'
  const signURL = 'https://account.webpilot.ai/'

  if (
    event.reason === chrome.runtime.OnInstalledReason.INSTALL
    // event.reason === chrome.runtime.OnInstalledReason.UPDATE
  ) {
    chrome.tabs.create({url: signURL})
  }
})

const storage = new Storage()
const swtichPopup = url => {
  if (!url) {
    return
  }

  if (url.startsWith('chrome:') || url.startsWith('chrome-extension:')) {
    chrome.action.setPopup({popup: 'popup.html'})
  } else {
    chrome.action.setPopup({popup: ''})
  }
}

chrome.tabs.onActivated.addListener(({tabId}) => {
  chrome.tabs.get(tabId, tab => {
    swtichPopup(tab?.url)
  })
})
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  swtichPopup(changeInfo.url)

  if (changeInfo.status !== 'complete') return

  const reloadTabId = await storage.get('RELOAD_TAB_ID')
  if (reloadTabId !== tabId) return

  await storage.remove('RELOAD_TAB_ID')
  // The content script mounts asynchronously after load, so keep trying for a while
  openWidget(tabId, AFTER_RELOAD_RETRY_MS).catch(() => {})
})

// const openPopup = () => {
//   const {origin} = window.location
//   window.postMessage('OPEN_POPUP', origin)
// }

const CLICK_RETRY_MS = 1500
const AFTER_RELOAD_RETRY_MS = 15000
const RETRY_INTERVAL_MS = 300

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

/** Ask the tab's content script to show the widget, retrying until it is reachable or time runs out. */
const openWidget = async (tabId, retryMs = 0) => {
  const deadline = Date.now() + retryMs

  for (;;) {
    try {
      await chrome.tabs.sendMessage(tabId, {name: MESSAGING_EVENT.SHOW_POPUP})
      return
    } catch (error) {
      if (Date.now() >= deadline) throw error
      await sleep(RETRY_INTERVAL_MS)
    }
  }
}

const popupHandler = async tab => {
  const config = await storage.get(WEBPILOT_CONFIG_STORAGE_KEY)

  if (!config || !config.isFinishSetup || !config.isAuth) {
    // const [tab] = await chrome.tabs.query({
    //   active: true,
    //   currentWindow: true,
    // })

    const currentUrl = tab?.url
    // can't get current open page url
    if (currentUrl === undefined) return

    const signURL = 'https://account.webpilot.ai/'
    const welcomeUrl = chrome?.runtime?.getURL('tabs/index.html')

    // aready in welcome page
    if (currentUrl === signURL || currentUrl === welcomeUrl) {
      return
    }

    chrome.tabs.create({url: signURL})
  } else {
    try {
      // The page may still be loading its content script
      await openWidget(tab.id, CLICK_RETRY_MS)
    } catch (error) {
      // No content script in this tab (opened before the extension was installed or reloaded)
      await storage.set('RELOAD_TAB_ID', tab.id)
      chrome.tabs.reload(tab.id)
    }
  }

  // chrome.scripting.executeScript({
  //   target: {tabId: tab.id},
  //   func: openPopup,
  // })
}

chrome.action.onClicked.addListener(popupHandler)
