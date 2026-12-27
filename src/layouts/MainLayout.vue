<template>
  <q-layout view="lHh Lpr lFf">
    <q-header elevated class="gc-header">
      <q-toolbar class="gc-toolbar">
        <q-toolbar-title class="gc-header-title"> Checkers Game Pro </q-toolbar-title>

        <div class="gc-header-title">Dev. Luis Manuel Gimón</div>
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<style scoped>
.gc-header {
  background: linear-gradient(90deg, #0b1933 0%, #142c57 50%, #0b1933 100%);
  border-bottom: 1px solid rgba(245, 166, 35, 0.35);
}

.gc-toolbar {
  min-height: 56px;
  padding-inline: clamp(14px, 3vw, 36px);
}

.gc-header-title {
  font-size: clamp(1rem, 1.35vw, 1.45rem);
  font-weight: 700;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.gc-header-dev {
  font-size: clamp(0.82rem, 1.05vw, 1.15rem);
  font-weight: 500;
  color: rgba(226, 232, 240, 0.9);
  white-space: nowrap;
}

@media (min-width: 1280px) {
  .gc-toolbar {
    min-height: 64px;
  }
}
</style>
