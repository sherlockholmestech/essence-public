<script setup lang="ts">
definePageMeta({ layout: false })

const supabase = useSupabaseClient()
const router = useRouter()

const form = reactive({ email: '', password: '' })
const error = ref('')
const loading = ref(false)

async function signup() {
  error.value = ''
  loading.value = true
  const { error: err } = await supabase.auth.signUp({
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
            Create your account
          </p>
        </div>

        <UCard>
          <form class="space-y-4" @submit.prevent="signup">
            <UFormField label="Email">
              <UInput v-model="form.email" type="email" placeholder="you@example.com" required class="w-full" />
            </UFormField>
            <UFormField label="Password">
              <UInput v-model="form.password" type="password" placeholder="Min. 6 characters" required minlength="6" class="w-full" />
            </UFormField>

            <UAlert v-if="error" color="error" :description="error" />

            <UButton type="submit" :loading="loading" class="w-full" block>
              Create account
            </UButton>
          </form>
        </UCard>

        <p class="text-center text-sm text-muted">
          Already have an account?
          <NuxtLink to="/auth/login" class="text-primary hover:underline">
            Sign in
          </NuxtLink>
        </p>
      </div>
    </div>
  </UApp>
</template>
