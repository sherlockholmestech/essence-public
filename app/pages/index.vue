<template>
  <div>
    <UPageHero
      title="Learn anything by teaching it."
      description="Upload your notes and explain them to AI students who ask the awkward questions you forgot to ask yourself. The Feynman technique, supercharged."
      :links="[
        {
          label: 'Start teaching',
          to: '/auth/signup',
          trailingIcon: 'i-lucide-arrow-right',
          size: 'xl',
        },
        {
          label: 'Sign in',
          to: '/auth/login',
          size: 'xl',
          color: 'neutral',
          variant: 'subtle',
        },
      ]"
    />

    <UPageSection
      title="How it works"
      description="Three steps to deeper understanding."
      :features="[
        {
          icon: 'i-lucide-upload',
          title: '1. Upload your notes',
          description:
            'Drop in a PDF, Markdown, or plain text file of anything you want to learn — a lecture, a book chapter, a concept.',
        },
        {
          icon: 'i-lucide-users',
          title: '2. Teach the students',
          description:
            'Five AI students — each with distinct academic misconceptions — will question you. Your job is to explain clearly enough that they actually understand.',
        },
        {
          icon: 'i-lucide-chart-bar',
          title: '3. See your gaps',
          description:
            'After the session, get a detailed breakdown of what you explained well and where your understanding actually had holes.',
        },
      ]"
    />

    <UPageSection>
      <UPageCTA
        title="The best way to learn is to teach"
        description="If you can't explain it simply, you don't understand it well enough. Essence makes that uncomfortable truth productive."
        variant="subtle"
        :links="[
          {
            label: 'Get started free',
            to: '/auth/signup',
            trailingIcon: 'i-lucide-arrow-right',
            color: 'neutral',
          },
        ]"
      />
    </UPageSection>
  </div>
</template>
