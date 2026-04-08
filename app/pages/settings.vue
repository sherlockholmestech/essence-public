<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const router = useRouter()

// --- Email ---
const emailForm = reactive({ email: '' })
const emailStatus = ref<'idle' | 'loading' | 'success' | 'error'>('idle')
const emailError = ref('')

onMounted(() => { emailForm.email = user.value?.email || '' })

async function updateEmail() {
  emailError.value = ''
  emailStatus.value = 'loading'
  const { error } = await supabase.auth.updateUser({ email: emailForm.email })
  if (error) {
    emailError.value = error.message
    emailStatus.value = 'error'
  } else {
    emailStatus.value = 'success'
  }
}

// --- Password ---
const passwordForm = reactive({ password: '', confirm: '' })
const passwordStatus = ref<'idle' | 'loading' | 'success' | 'error'>('idle')
const passwordError = ref('')

async function updatePassword() {
  passwordError.value = ''
  if (passwordForm.password.length < 8) {
    passwordError.value = 'Password must be at least 8 characters.'
    return
  }
  if (passwordForm.password !== passwordForm.confirm) {
    passwordError.value = 'Passwords do not match.'
    return
  }
  passwordStatus.value = 'loading'
  const { error } = await supabase.auth.updateUser({ password: passwordForm.password })
  if (error) {
    passwordError.value = error.message
    passwordStatus.value = 'error'
  } else {
    passwordForm.password = ''
    passwordForm.confirm = ''
    passwordStatus.value = 'success'
  }
}

// --- Delete account ---
const deleteConfirm = ref('')
const deleteStatus = ref<'idle' | 'loading'>('idle')
const deleteError = ref('')
const DELETE_PHRASE = 'delete my account'

async function deleteAccount() {
  if (deleteConfirm.value !== DELETE_PHRASE) return
  deleteError.value = ''
  deleteStatus.value = 'loading'
  try {
    await $fetch('/api/user/delete', { method: 'POST' })
    await supabase.auth.signOut()
    router.push('/')
  } catch (err: any) {
    deleteError.value = err?.data?.message || 'Failed to delete account.'
    deleteStatus.value = 'idle'
  }
}
</script>

<template>
  <div>
    <UContainer class="py-10 max-w-xl space-y-6">

      <!-- Header -->
      <div>
        <p class="text-[10px] font-mono tracking-[0.2em] text-neutral-600 uppercase mb-1">Account</p>
        <h1 class="text-2xl font-bold text-neutral-100 tracking-tight">Settings</h1>
      </div>

      <!-- Email -->
      <div class="rounded-xl border border-neutral-800 bg-neutral-900/50 overflow-hidden">
        <div class="px-5 py-4 border-b border-neutral-800">
          <p class="text-sm font-semibold text-neutral-200">Email address</p>
          <p class="text-xs text-neutral-500 mt-0.5">A confirmation will be sent to your new address.</p>
        </div>
        <form class="px-5 py-4 space-y-3" @submit.prevent="updateEmail">
          <UInput
            v-model="emailForm.email"
            type="email"
            required
            placeholder="you@example.com"
            class="w-full"
            :disabled="emailStatus === 'loading'"
          />
          <div v-if="emailStatus === 'success'" class="text-xs text-emerald-400 font-mono">
            Confirmation sent — check your new inbox.
          </div>
          <div v-else-if="emailError" class="text-xs text-red-400">{{ emailError }}</div>
          <div class="flex justify-end">
            <button
              type="submit"
              :disabled="emailStatus === 'loading' || emailForm.email === user?.email"
              class="flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <UIcon v-if="emailStatus === 'loading'" name="i-lucide-loader" class="size-3.5 animate-spin" />
              Update email
            </button>
          </div>
        </form>
      </div>

      <!-- Password -->
      <div class="rounded-xl border border-neutral-800 bg-neutral-900/50 overflow-hidden">
        <div class="px-5 py-4 border-b border-neutral-800">
          <p class="text-sm font-semibold text-neutral-200">Password</p>
          <p class="text-xs text-neutral-500 mt-0.5">Minimum 8 characters.</p>
        </div>
        <form class="px-5 py-4 space-y-3" @submit.prevent="updatePassword">
          <UInput
            v-model="passwordForm.password"
            type="password"
            placeholder="New password"
            class="w-full"
            :disabled="passwordStatus === 'loading'"
          />
          <UInput
            v-model="passwordForm.confirm"
            type="password"
            placeholder="Confirm new password"
            class="w-full"
            :disabled="passwordStatus === 'loading'"
          />
          <div v-if="passwordStatus === 'success'" class="text-xs text-emerald-400 font-mono">
            Password updated.
          </div>
          <div v-else-if="passwordError" class="text-xs text-red-400">{{ passwordError }}</div>
          <div class="flex justify-end">
            <button
              type="submit"
              :disabled="passwordStatus === 'loading' || !passwordForm.password"
              class="flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <UIcon v-if="passwordStatus === 'loading'" name="i-lucide-loader" class="size-3.5 animate-spin" />
              Update password
            </button>
          </div>
        </form>
      </div>

      <!-- Danger zone -->
      <div class="rounded-xl border border-red-900/50 bg-red-950/10 overflow-hidden">
        <div class="px-5 py-4 border-b border-red-900/40">
          <p class="text-sm font-semibold text-red-400">Delete account</p>
          <p class="text-xs text-neutral-500 mt-0.5">
            Permanently deletes your account, all notes, and all sessions. This cannot be undone.
          </p>
        </div>
        <form class="px-5 py-4 space-y-3" @submit.prevent="deleteAccount">
          <p class="text-xs text-neutral-500">
            Type <span class="font-mono text-neutral-300">{{ DELETE_PHRASE }}</span> to confirm.
          </p>
          <UInput
            v-model="deleteConfirm"
            :placeholder="DELETE_PHRASE"
            class="w-full font-mono"
            :disabled="deleteStatus === 'loading'"
          />
          <div v-if="deleteError" class="text-xs text-red-400">{{ deleteError }}</div>
          <div class="flex justify-end">
            <button
              type="submit"
              :disabled="deleteConfirm !== DELETE_PHRASE || deleteStatus === 'loading'"
              class="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <UIcon v-if="deleteStatus === 'loading'" name="i-lucide-loader" class="size-3.5 animate-spin" />
              Delete my account
            </button>
          </div>
        </form>
      </div>

    </UContainer>
  </div>
</template>
