<script setup lang="ts">
import Notebook from './components/Notebook.vue'
import './assets/paper.css'
const grade = (id: string, answer: string) =>
  $fetch<{ correct: boolean; note: string }>('/api/practice', {
    method: 'POST',
    body: { id, answer },
    retry: 0,
  })
</script>
<template><Notebook :grade="grade" /></template>
