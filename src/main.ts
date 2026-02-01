import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { i18n } from './plugins/i18n'
import { vuetify } from './plugins/vuetify'

const app = createApp(App)

app.use(createPinia()).use(router).use(i18n).use(vuetify)

app.mount('#app')
