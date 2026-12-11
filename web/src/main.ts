import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { installDesktopSaves } from './desktop/desktopStorage'
// Lantern tokens, fonts, base styles and the inline game tags
import './lantern/lantern.css'
// The order in which the stage's parts lie over one another
import './lantern/layers.css'

// The desktop game's saves live in files of their own; set up before anything reads them.
installDesktopSaves()

const app = createApp(App)
app.use(createPinia())
app.mount('#app')
