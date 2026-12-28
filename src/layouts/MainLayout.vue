<template>
  <q-layout view="lHh Lpr lFf" class="gc-layout" :class="{ 'gc-layout--embed': isEmbedMode }">
    <q-header v-if="!isEmbedMode" elevated class="gc-header">
      <q-toolbar class="gc-toolbar">
        <q-toolbar-title class="gc-title">Checkers Game Pro</q-toolbar-title>
        <div class="gc-dev">Dev. Luis Manuel Gimón</div>
      </q-toolbar>
    </q-header>

    <q-page-container class="gc-page-container">
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const isEmbedMode = computed(() => {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('embed') === '1' || window.self !== window.top;
});
</script>

<style scoped>
.gc-layout {
  height: 100dvh;
  max-height: 100dvh;
  overflow: hidden;
  background: #060913;
}

.gc-page-container {
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: #060913;
}

.gc-header {
  background: linear-gradient(90deg, #0b1933 0%, #142c57 50%, #0b1933 100%);
  border-bottom: 1px solid rgba(245, 166, 35, 0.35);
}

.gc-toolbar,
.gc-header :deep(.q-toolbar) {
  min-height: 38px !important;
  height: 38px;
  padding-inline: clamp(10px, 2vw, 24px);
  gap: 10px;
}

.gc-title,
.gc-header :deep(.q-toolbar__title) {
  min-height: 0;
  padding: 0;
  font-size: clamp(0.92rem, 1.05vw, 1.12rem);
  line-height: 38px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.gc-dev {
  font-size: clamp(0.74rem, 0.85vw, 0.9rem);
  line-height: 1;
  font-weight: 500;
  color: rgba(226, 232, 240, 0.9);
  white-space: nowrap;
}

@media (min-width: 1280px) {
  .gc-toolbar,
  .gc-header :deep(.q-toolbar) {
    min-height: 40px !important;
    height: 40px;
  }

  .gc-title,
  .gc-header :deep(.q-toolbar__title) {
    line-height: 40px;
  }
}
</style>
