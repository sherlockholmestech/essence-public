<script setup lang="ts">
definePageMeta({ layout: false })

const supabase = useSupabaseClient()
const router = useRouter()

const form = reactive({ email: '', password: '' })
const error = ref('')
const loading = ref(false)

async function login() {
  error.value = ''
  loading.value = true
  const { error: err } = await supabase.auth.signInWithPassword({
    email: form.email,
    password: form.password
  })
  loading.value = false
  if (err) {
    error.value = err.message
  } else {
    router.push('/dashboard')
  }
}
</script>

<template>
  <UApp>
    <div class="min-h-screen flex items-center justify-center px-4">
      <div class="w-full max-w-sm space-y-6">
        <div class="text-center space-y-1">
          <NuxtLink to="/" class="text-2xl font-semibold tracking-tight">
            essence
          </NuxtLink>
          <p class="text-sm text-muted">
            Sign in to your account
          </p>
        </div>

        <UCard>
          <form class="space-y-4" @submit.prevent="login">
            <UFormField label="Email">
              <UInput v-model="form.email" type="email" placeholder="you@example.com" required class="w-full" />
            </UFormField>
            <UFormField label="Password">
              <UInput v-model="form.password" type="password" placeholder="••••••••" required class="w-full" />
            </UFormField>

            <UAlert v-if="error" color="error" :description="error" />

            <UButton type="submit" :loading="loading" class="w-full" block>
              Sign in
            </UButton>
          </form>
        </UCard>

        <p class="text-center text-sm text-muted">
          No account?
          <NuxtLink to="/auth/signup" class="text-primary hover:underline">
            Sign up
          </NuxtLink>
        </p>
      </div>
    </div>
  </UApp>
</template>
