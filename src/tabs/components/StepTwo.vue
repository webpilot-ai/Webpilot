<template>
  <section :class="stepTwo.wrap">
    <WelcomeTitle @on-prev="goBack">{{ $gettext('Set up API') }}</WelcomeTitle>
    <ol :class="stepTwo.selector">
      <li
        :class="[
          stepTwo['selector__radio'],
          {[stepTwo['selector__radio--active']]: selectedOption === DEFAULT_SERVICE},
        ]"
      >
        <input
          id="option1"
          v-model="selectedOption"
          :class="stepTwo['radio-body']"
          name="option"
          type="radio"
          :value="DEFAULT_SERVICE"
          @change="handleOptionChange"
        />
        <label for="option1">{{ $gettext('Webpilot Credit') }}</label>
      </li>
      <li
        :class="[
          stepTwo['selector__radio'],
          {[stepTwo['selector__radio--active']]: selectedOption === CUSTOM_SERVICE},
        ]"
      >
        <input
          id="option2"
          v-model="selectedOption"
          :class="stepTwo['radio-body']"
          name="option"
          type="radio"
          :value="CUSTOM_SERVICE"
          @change="handleOptionChange"
        />
        <label for="option2">{{ $gettext('OpenAI Credits') }}</label>
      </li>
    </ol>
    <article>
      <section v-if="selectedOption === DEFAULT_SERVICE" :class="stepTwo.introduction">
        <article :class="stepTwo['introduction-detail']">
          <span
            >{{ $gettext('Enjoy Webpilot AI for') }} <b>{{ $gettext('FREE') }}</b></span
          >
          <span>{{ $gettext('up to 50 times/week') }}</span>
          <p>{{ $gettext('Setup your own API key, to enjoy more') }}</p>
        </article>
        <ImageFreePlan />
      </section>
      <section v-if="selectedOption === CUSTOM_SERVICE" :class="stepTwo.configuration">
        <ServerTypeSelector v-model="serverName" :class="stepTwo['dropdown-menu']" />

        <template v-if="serverName === SERVER_NAME.OPENAI_OFFICIAL">
          <WebpilotInput
            v-model="openAIOfficialForm.apiKey"
            :class="stepTwo.gap"
            placeholder="API key from OpenAI"
          />
          <WebpilotInput
            v-model="openAIOfficialForm.model"
            :class="stepTwo.gap"
            placeholder="Model ID"
          />
          <p :class="stepTwo['model-hint']">
            Model IDs: <a :href="OPENAI_MODELS_URL" target="_blank">OpenAI model list</a>
          </p>

          <article :class="[stepTwo.guide]">
            <SettingAlert :class="stepTwo['guide-content']" title="How">
              <template #desc>
                Log into
                <a href="https://platform.openai.com/account/api-keys" target="_blank">
                  Open AI > API Keys</a
                >. Click “Create new secret key”, and get yours.
              </template>
            </SettingAlert>
          </article>
        </template>

        <template v-else-if="serverName === SERVER_NAME.OPENAI_PROXY">
          <WebpilotInput
            v-model="openAiProxyForm.apiKey"
            :class="stepTwo.gap"
            placeholder="OPENAI_API_KEY"
          />
          <WebpilotInput
            v-model="openAiProxyForm.apiHost"
            :class="stepTwo.gap"
            placeholder="OPENAI_API_HOST"
          />
          <WebpilotInput
            v-model="openAiProxyForm.model"
            :class="stepTwo.gap"
            placeholder="Model ID"
          />
          <p :class="stepTwo['model-hint']">
            Use a model your server offers, for example from the
            <a :href="OPENAI_MODELS_URL" target="_blank">OpenAI model list</a>
          </p>
        </template>

        <template v-else-if="serverName === SERVER_NAME.AZURE_PROXY">
          <WebpilotInput
            v-model="azureProxyForm.apiKey"
            :class="stepTwo.gap"
            placeholder="API_KEY"
          />
          <WebpilotInput
            v-model="azureProxyForm.apiHost"
            :class="stepTwo.gap"
            placeholder="API_HOST"
          />
          <WebpilotInput
            v-model="azureProxyForm.apiVersion"
            :class="stepTwo.gap"
            placeholder="API_VERSION"
          />
          <WebpilotInput
            v-model="azureProxyForm.deploymentID"
            :class="stepTwo.gap"
            placeholder="DEPLOYMENT_ID"
          />
          <p :class="stepTwo['model-hint']">
            The deployment decides the model. Available models:
            <a :href="AZURE_MODELS_URL" target="_blank">Azure OpenAI model list</a>
          </p>
        </template>

        <template v-else-if="currentProvider">
          <WebpilotInput
            v-model="providerForm.apiKey"
            :class="stepTwo.gap"
            :placeholder="`API key from ${currentProvider.name}`"
            @blur="loadProviderModels"
          />
          <WebpilotInput
            v-model="providerForm.model"
            :class="stepTwo.gap"
            :placeholder="providerModels.length ? 'Model (pick or type)' : 'Model ID'"
            list="webpilot-welcome-provider-models"
            @focus="loadProviderModels"
          />
          <datalist id="webpilot-welcome-provider-models">
            <option v-for="model in providerModels" :key="model" :value="model" />
          </datalist>
          <p :class="stepTwo['model-hint']">
            Model IDs:
            <a :href="currentProvider.modelsURL" target="_blank"
              >{{ currentProvider.name }} model list</a
            >
          </p>

          <article :class="[stepTwo.guide]">
            <SettingAlert :class="stepTwo['guide-content']" title="How">
              <template #desc>
                Create a key at
                <a :href="currentProvider.keyURL" target="_blank">{{ currentProvider.name }}</a
                >. After you enter it, the model field lists the models your key can use.
              </template>
            </SettingAlert>
          </article>
        </template>
      </section>
      <div v-if="isWarning" :class="stepTwo['warn-txt']">
        <WebpilotAlert :tips="errorMessage" :type="'error'" />
      </div>
      <footer :class="stepTwo['nav-btn']">
        <WebpilotButton :disabled="isFreezing" :loading="loading" :value="'NEXT'" @click="onNext" />
      </footer>
    </article>
  </section>
</template>

<script setup>
import {computed, ref, watch} from 'vue'

// import useStore from '@/stores/store'
import {SERVER_NAME} from '@/config'
import {AZURE_MODELS_URL, OPENAI_DEFAULT_MODEL, OPENAI_MODELS_URL, PROVIDERS} from '@/providers'
import {listProviderModels} from '@/io'
import {$gettext} from '@/utils/i18n'
import ImageFreePlan from '@/components/image/ImageFreePlan.vue'
import SettingAlert from '@/options/components/SettingAlert.vue'
import ServerTypeSelector from '@/options/components/ServerTypeSelector.vue'
import WebpilotInput from '@/options/components/WebpilotInput.vue'
import WebpilotButton from '@/components/WebpilotButton.vue'
import WebpilotAlert from '@/components/WebpilotAlert.vue'

import WelcomeTitle from './WelcomeTitle.vue'

const DEFAULT_SERVICE = 'general'
const CUSTOM_SERVICE = 'personal'
const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({}),
  },
  isFreezing: {
    type: Boolean,
    default: true,
  },
  isWarning: {
    type: Boolean,
    default: false,
  },
  success: {
    type: Boolean,
    default: false,
  },
  error: {
    type: Boolean,
    default: false,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  errorMessage: {
    type: String,
    default: '',
  },
})
// const storeConfig = useStore()
const emits = defineEmits(['update:modelValue', 'onPrev', 'onNext', 'onRefresh'])
const goBack = () => emits('onPrev')
const onNext = () => emits('onNext')

const selectedOption = ref(
  props.modelValue.selectedOption === DEFAULT_SERVICE ? DEFAULT_SERVICE : CUSTOM_SERVICE
)
const serverName = ref(props.modelValue.serverName || SERVER_NAME.OPENAI_OFFICIAL)
const openAIOfficialForm = ref(
  props.modelValue.openAIOfficialForm || {apiKey: '', model: OPENAI_DEFAULT_MODEL}
)
const openAiProxyForm = ref(
  props.modelValue.openAiProxyForm || {apiKey: '', apiHost: '', model: OPENAI_DEFAULT_MODEL}
)
const providerForm = ref(props.modelValue.providerForm || {apiKey: '', model: ''})
const providerModels = ref([])

const currentProvider = computed(() => PROVIDERS[serverName.value] || null)

let loadedModelsFor = ''
const loadProviderModels = async () => {
  const providerId = serverName.value
  const {apiKey} = providerForm.value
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
const azureProxyForm = ref(
  props.modelValue.azureProxyForm || {apiKey: '', apiHost: '', apiVersion: '', deploymentID: ''}
)

const handleOptionChange = event => {
  const {value} = event.target
  selectedOption.value = value
}

/** Send the whole form state at once so separate updates never overwrite each other */
const emitState = () =>
  emits('update:modelValue', {
    ...props.modelValue,
    selectedOption: selectedOption.value,
    serverName: serverName.value,
    openAIOfficialForm: openAIOfficialForm.value,
    openAiProxyForm: openAiProxyForm.value,
    azureProxyForm: azureProxyForm.value,
    providerForm: providerForm.value,
  })

watch(selectedOption, (newValue, oldValue) => {
  if (newValue !== oldValue) emits('onRefresh')
})
watch(serverName, (newValue, oldValue) => {
  if (newValue !== oldValue) emits('onRefresh')
  if (PROVIDERS[newValue]) {
    // Each provider starts with an empty key and its default model
    providerForm.value = {apiKey: '', model: PROVIDERS[newValue].defaultModel}
    providerModels.value = []
  }
})
watch(
  [selectedOption, serverName, openAIOfficialForm, openAiProxyForm, azureProxyForm, providerForm],
  emitState,
  {deep: true}
)
</script>

<style module="stepTwo" lang="scss">
.selector {
  display: flex;
  justify-content: space-between;
  width: 316px;
  margin: 0 auto 24px;
  margin-top: 36px;
  padding: 0;
}

.selector__radio {
  display: flex;
  align-items: center;
  margin: 0 0 4px;
  line-height: 25px;

  label {
    width: 112px;
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
  }

  &--active label {
    color: #292929;
    font-weight: 600;
  }
}

.radio-body {
  width: 16px;
  height: 16px;
  margin: 0 8px 0 0;
  border: 1px solid #4f5aff;
  border-radius: 16px;
  cursor: pointer;
  appearance: none;

  &:checked {
    position: relative;
  }

  &:checked::before {
    position: absolute;
    top: 2px;
    left: 2px;
    display: block;
    width: 10px;
    height: 10px;
    background-color: #4f5aff;
    border-radius: 50%;
    content: '';
  }
}

.introduction {
  text-align: center;
}

.introduction-detail {
  box-sizing: border-box;
  width: 377px;
  height: 98px;
  margin: 0 auto;
  padding: 12px;
  color: #292929;
  background-color: #f8faff;
  border-radius: 10px;

  span {
    display: block;
    font-weight: 400;
    font-size: 18px;
  }

  b {
    color: #4f5aff;
    font-weight: 600;
  }

  p {
    margin: 4px 0 0;
    color: #929497;
    font-weight: 400;
    font-size: 14px;
    line-height: 1;
  }
}

.configuration {
  padding-bottom: 24px;
  text-align: center;

  .gap {
    margin-top: 24px;
  }

  .dropdown-menu {
    display: inline-block;
  }

  .guide {
    width: 360px;
    margin: 24px auto 0;
  }

  .guide-content {
    text-align: left;
  }

  .model-hint {
    width: 360px;
    margin: 6px auto 0;
    color: #929497;
    font-size: 12px;
    text-align: left;

    a {
      color: inherit;
      text-decoration: underline;
    }
  }
}

.nav-btn {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-top: 88px;
}

.warn-txt {
  margin-top: 20px;
}
</style>
