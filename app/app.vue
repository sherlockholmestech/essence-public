<script setup lang="ts">
const user = useSupabaseUser()
const supabase = useSupabaseClient()
const router = useRouter()

useHead({
  meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }],
  link: [{ rel: 'icon', href: '/favicon.ico' }],
  htmlAttrs: { lang: 'en' }
})

useSeoMeta({
  title: 'Essence — Learn by Teaching',
  description: 'Upload your notes and teach AI students using the Feynman technique.'
})

async function logout() {
  await supabase.auth.signOut()
  router.push('/')
}
</script>

<template>
  <UApp>
    <UHeader>
      <template #left>
        <NuxtLink to="/" class="flex items-center gap-2 group">
          <div class="size-6 rounded-md bg-primary-500 flex items-center justify-center shadow-sm">
            <UIcon name="i-lucide-brain" class="size-3.5 text-white" />
          </div>
          <span class="font-bold text-base tracking-tight">essence</span>
        </NuxtLink>
      </template>
      <template #right>
        <template v-if="user">
          <UButton to="/dashboard" variant="ghost" color="neutral" size="sm">
            Dashboard
          </UButton>
          <UButton to="/settings" variant="ghost" color="neutral" size="sm">
            Settings
          </UButton>
          <UButton variant="ghost" color="neutral" size="sm" @click="logout">
            Sign out
          </UButton>
        </template>
        <template v-else>
          <UButton to="/auth/login" variant="ghost" color="neutral" size="sm">
            Sign in
          </UButton>
          <UButton to="/auth/signup" size="sm">
            Get started
          </UButton>
        </template>
        <UColorModeButton />
      </template>
    </UHeader>

    <UMain>
      <NuxtPage />
    </UMain>
  </UApp>
</template>
