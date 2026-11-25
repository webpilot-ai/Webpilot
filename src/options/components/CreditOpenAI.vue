<template>
  <div :class="$style['openai-credit-wrap']">
    <ServerTypeSelector v-model="serverName" />

    <template v-if="serverName === SERVER_NAME.OPENAI_OFFICIAL">
      <WebpilotInput v-model="openAIOfficialForm.apiKey" placeholder="API key from OpenAI" />
      <WebpilotInput v-model="openAIOfficialForm.model" placeholder="Model ID" />
      <p :class="$style['model-hint']">
        Model IDs: <a :href="OPENAI_MODELS_URL" target="_blank">OpenAI model list</a>
      </p>

      <SettingAlert
        v-if="success || error"
        :color="success ? '#318619' : '#CC0000'"
        inline
        :title="success ? 'Successfully added API Key' : 'Invalid Key'"
      >
        <template #icon>
          <IconAlertSuccess v-if="success" />
          <IconAlertError v-else />
        </template>
      </SettingAlert>

      <div :class="$style['openai-guide']">
        <SettingAlert title="How">
          <template #desc>
            Log into
            <a href="https://platform.openai.com/account/api-keys" target="_blank">
              Open AI > API Keys</a
            >. Click “Create new secret key”, and get yours.
          </template>
        </SettingAlert>
      </div>
    </template>

    <template v-else-if="serverName === SERVER_NAME.OPENAI_PROXY">
      <WebpilotInput v-model="openAiProxyForm.apiKey" placeholder="OPENAI_API_KEY" />
      <WebpilotInput v-model="openAiProxyForm.apiHost" placeholder="OPENAI_API_HOST" />
      <WebpilotInput v-model="openAiProxyForm.model" placeholder="Model ID" />
      <p :class="$style['model-hint']">
        Use a model your server offers, for example from the
        <a :href="OPENAI_MODELS_URL" target="_blank">OpenAI model list</a>
      </p>
    </template>

    <template v-else-if="serverName === SERVER_NAME.AZURE_PROXY">
      <WebpilotInput v-model="azureProxyForm.apiKey" placeholder="API_KEY" />
      <WebpilotInput v-model="azureProxyForm.apiHost" placeholder="API_HOST" />
      <WebpilotInput v-model="azureProxyForm.apiVersion" placeholder="API_VERSION" />
      <WebpilotInput v-model="azureProxyForm.deploymentID" placeholder="DEPLOYMENT_ID" />
      <p :class="$style['model-hint']">
        The deployment decides the model. Available models:
        <a :href="AZURE_MODELS_URL" target="_blank">Azure OpenAI model list</a>
      </p>
    </template>

    <template v-else-if="currentProvider">
      <WebpilotInput
        v-model="providerForm.apiKey"
        :placeholder="`API key from ${currentProvider.name}`"
        @blur="loadProviderModels"
      />
      <WebpilotInput
        v-model="providerForm.model"
        :placeholder="providerModels.length ? 'Model (pick or type)' : 'Model ID'"
        list="webpilot-provider-models"
        @focus="loadProviderModels"
      />
      <datalist id="webpilot-provider-models">
        <option v-for="model in providerModels" :key="model" :value="model" />
      </datalist>
      <p :class="$style['model-hint']">
        Model IDs:
        <a :href="currentProvider.modelsURL" target="_blank"
          >{{ currentProvider.name }} model list</a
        >
      </p>

      <SettingAlert
        v-if="success || error"
        :color="success ? '#318619' : '#CC0000'"
        inline
        :title="success ? 'Successfully added API Key' : errorMessage || 'Request failed'"
      >
        <template #icon>
          <IconAlertSuccess v-if="success" />
          <IconAlertError v-else />
        </template>
      </SettingAlert>

      <div :class="$style['openai-guide']">
        <SettingAlert title="How">
          <template #desc>
            Create a key at
            <a :href="currentProvider.keyURL" target="_blank">{{ currentProvider.name }}</a
            >. After you enter it, the model field lists the models your key can use.
          </template>
        </SettingAlert>
      </div>
    </template>

    <div :class="$style['btn-wrap']">
      <WebpilotButton
        :class="$style['save-btn']"
        :disabled="isDisableSaveConfig"
        :loading="loading"
        value="SAVE CHANGES"
        @click="save"
      />
      <template v-if="serverName === SERVER_NAME.AZURE_PROXY">
        <SettingAlert
          v-if="success || error"
          :color="success ? '#318619' : '#CC0000'"
          inline
          :title="success ? 'Success' : 'Failed to update'"
        >
          <template #icon>
            <IconAlertSuccess v-if="success" />
            <IconAlertError v-else />
          </template>
        </SettingAlert>
      </template>
    </div>
  </div>
</template>
<script setup lang="ts">
import {computed, reactive, ref, onMounted, watch} from 'vue'

import {API_ORIGINS, OPENAI_BASE_URL, SERVER_NAME} from '@/config'
import {
  AZURE_MODELS_URL,
  OPENAI_DEFAULT_MODEL,
  OPENAI_MODELS_URL,
  PROVIDERS,
  isProvider,
} from '@/providers'
import {listProviderModels} from '@/io'
import useAskAi from '@/hooks/useAskAi'
import WebpilotButton from '@/components/WebpilotButton.vue'
import useStore from '@/stores/store'
import IconAlertSuccess from '@/components/icon/IconAlertSuccess.vue'
import IconAlertError from '@/components/icon/IconAlertError.vue'

import ServerTypeSelector from './ServerTypeSelector.vue'
import WebpilotInput from './WebpilotInput.vue'
import SettingAlert from './SettingAlert.vue'

const store = useStore()

const openAIOfficialForm = reactive({
  apiKey: '',
  model: OPENAI_DEFAULT_MODEL,
})

const openAiProxyForm = reactive({
  apiKey: '',
  apiHost: '',
  model: OPENAI_DEFAULT_MODEL,
})

const azureProxyForm = reactive({
  apiKey: '',
  apiHost: '',
  apiVersion: '',
  deploymentID: '',
})

const providerForm = reactive({
  apiKey: '',
  model: '',
})

const providerModels = ref([])

const serverName = ref(SERVER_NAME.OPENAI_OFFICIAL)

const currentProvider = computed(() => PROVIDERS[serverName.value] || null)

const isSavedProvider = name =>
  store.config.apiOrigin === API_ORIGINS.PROVIDER && store.config.providerId === name

/** Fill the provider form from saved settings, or with the provider's defaults */
const resetProviderForm = name => {
  providerModels.value = []
  if (isSavedProvider(name)) {
    providerForm.apiKey = store.config.authKey
    providerForm.model = store.config.providerModel
  } else {
    providerForm.apiKey = ''
    providerForm.model = PROVIDERS[name]?.defaultModel || ''
  }
}

let loadedModelsFor = ''
const loadProviderModels = async () => {
  const providerId = serverName.value
  const {apiKey} = providerForm
  const cacheKey = `${providerId}:${apiKey}`
  if (!currentProvider.value || !apiKey || loadedModelsFor === cacheKey) return

  loadedModelsFor = cacheKey
  try {
    const models = await listProviderModels({providerId, authKey: apiKey})
    if (serverName.value === providerId) providerModels.value = models.sort()
  } catch (e) {
    loadedModelsFor = ''
  }
}

onMounted(() => {
  const {apiOrigin} = store.config

  if (apiOrigin === API_ORIGINS.PROVIDER && isProvider(store.config.providerId)) {
    serverName.value = store.config.providerId
    resetProviderForm(serverName.value)
    loadProviderModels()
  } else if (apiOrigin === API_ORIGINS.OPENAI) {
    const {authKey} = store.config
    serverName.value = SERVER_NAME.OPENAI_OFFICIAL
    openAIOfficialForm.apiKey = authKey
    // Older settings have no model saved and used gpt-4o-mini
    openAIOfficialForm.model = store.config.openaiModel || 'gpt-4o-mini'
  } else if (apiOrigin === API_ORIGINS.OPENAI_PROXY) {
    const {authKey, selfHostUrl} = store.config
    serverName.value = SERVER_NAME.OPENAI_PROXY
    openAiProxyForm.apiKey = authKey
    openAiProxyForm.apiHost = selfHostUrl
    openAiProxyForm.model = store.config.openaiModel || 'gpt-4o-mini'
  } else if (apiOrigin === API_ORIGINS.AZURE) {
    const {authKey, selfHostUrl, azureApiVersion, azureDeploymentID} = store.config
    serverName.value = SERVER_NAME.AZURE_PROXY
    azureProxyForm.apiHost = selfHostUrl
    azureProxyForm.apiKey = authKey
    azureProxyForm.apiVersion = azureApiVersion
    azureProxyForm.deploymentID = azureDeploymentID
  }
})

const isDisableSaveConfig = computed(() => {
  if (currentProvider.value) {
    return !providerForm.apiKey || !providerForm.model
  }

  if (serverName.value === SERVER_NAME.OPENAI_OFFICIAL) {
    const {apiKey, model} = openAIOfficialForm
    return !apiKey || !model
  }

  if (serverName.value === SERVER_NAME.OPENAI_PROXY) {
    const {apiKey, apiHost, model} = openAiProxyForm
    return !apiKey || !apiHost || !model
  }

  if (serverName.value === SERVER_NAME.AZURE_PROXY) {
    const {apiKey, apiHost, apiVersion, deploymentID} = azureProxyForm

    if (apiKey === '' || !apiKey) return true
    if (apiHost === '' || !apiHost) return true
    if (apiVersion === '' || !apiVersion) return true
    if (deploymentID === '' || !deploymentID) return true
  }

  return false
})

const {loading, success, error, errorMessage, askAi} = useAskAi()

const save = async () => {
  // check config change

  // check token
  try {
    if (currentProvider.value) {
      const providerId = serverName.value
      const authKey = providerForm.apiKey.trim()
      const providerModel = providerForm.model.trim()

      await askAi({
        authKey,
        command: 'Say hi',
        apiOrigin: API_ORIGINS.PROVIDER,
        providerId,
        providerModel,
      })

      store.setConfig({
        ...store.config,
        apiOrigin: API_ORIGINS.PROVIDER,
        isAuth: true,
        isFinishSetup: true,
        authKey,
        selfHostUrl: '',
        providerId,
        providerModel,
      })
      return
    }

    let authKey = ''
    let apiHost = ''
    let apiOrigin = API_ORIGINS.OPENAI
    let openaiModel = ''

    // OpenAI Official
    if (serverName.value === SERVER_NAME.OPENAI_OFFICIAL) {
      authKey = openAIOfficialForm.apiKey
      apiHost = OPENAI_BASE_URL
      openaiModel = openAIOfficialForm.model.trim()
    }

    // OpenAIProxy
    if (serverName.value === SERVER_NAME.OPENAI_PROXY) {
      authKey = openAiProxyForm.apiKey
      apiHost = openAiProxyForm.apiHost
      apiOrigin = API_ORIGINS.OPENAI_PROXY
      openaiModel = openAiProxyForm.model.trim()
    }

    // Azure API
    if (serverName.value === SERVER_NAME.AZURE_PROXY) {
      apiOrigin = API_ORIGINS.AZURE
      authKey = azureProxyForm.apiKey
      apiHost = `https://${azureProxyForm.apiHost}.openai.azure.com/openai/deployments/${azureProxyForm.deploymentID}/chat/completions?api-version=${azureProxyForm.apiVersion}`
    }

    await askAi({
      authKey,
      command: 'Say hi',
      url: apiHost,
      apiOrigin,
      azureApiVersion: azureProxyForm.apiVersion === '' ? null : azureProxyForm.apiVersion,
      azureDeploymentID: azureProxyForm.deploymentID === '' ? null : azureProxyForm.deploymentID,
      providerModel: openaiModel || null,
    })

    // update config
    if (serverName.value !== SERVER_NAME.AZURE_PROXY) {
      store.setConfig({
        ...store.config,
        apiOrigin,
        isAuth: true,
        isFinishSetup: true,
        authKey,
        selfHostUrl: apiHost,
        openaiModel,
      })
    } else {
      store.setConfig({
        ...store.config,
        apiOrigin,
        isAuth: true,
        isFinishSetup: true,
        authKey,
        selfHostUrl: azureProxyForm.apiHost,
        azureApiVersion: azureProxyForm.apiVersion,
        azureDeploymentID: azureProxyForm.deploymentID,
      })
    }
  } catch (error) {}
}

watch(serverName, (newValue, oldValue) => {
  if (newValue !== oldValue) {
    loading.value = false
    error.value = false
    success.value = false
    if (isProvider(newValue)) resetProviderForm(newValue)
  }
})
</script>

<style lang="scss" module>
.openai-credit-wrap {
  display: grid;
  row-gap: 16px;
}

.btn-wrap {
  display: flex;
  align-items: center;
  margin-top: 24px;
  column-gap: 16px;
}

.model-hint {
  margin: -8px 0 0;
  color: var(--color-icon-default-and-secondary-text, #6e7781);
  font-size: 12px;

  a {
    color: inherit;
    text-decoration: underline;
  }
}

.save-btn {
  width: 143px;
}
</style>
