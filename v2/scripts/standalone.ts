import { createApp } from 'vue'
import Notebook from '../app/components/Notebook.vue'
import { grade } from '../server/grade.mjs'
import '../app/assets/paper.css'
// This downloadable sandbox contains only sample answers. Never load a real test here.
createApp(Notebook, { grade: async (id: string, answer: string) => grade(id, answer) }).mount('#app')
