import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'dashboard',
      component: () => import('@/views/Dashboard.vue'),
    },
    /* Quick onboarding (full screen, no sidebar): landing → profile → role → gap → /mentors */
    {
      path: '/welcome',
      name: 'welcome',
      component: () => import('@/views/onboarding/Welcome.vue'),
      meta: { bare: true },
    },
    {
      path: '/welcome/profile',
      name: 'welcome-profile',
      component: () => import('@/views/onboarding/Profile.vue'),
      meta: { bare: true },
    },
    {
      path: '/welcome/role',
      name: 'welcome-role',
      component: () => import('@/views/onboarding/Role.vue'),
      meta: { bare: true },
    },
    {
      path: '/welcome/gap',
      name: 'welcome-gap',
      component: () => import('@/views/onboarding/Gap.vue'),
      meta: { bare: true },
    },
    {
      path: '/career',
      name: 'career',
      component: () => import('@/views/CareerLevels.vue'),
    },
    {
      path: '/target',
      name: 'target',
      component: () => import('@/views/TargetGaps.vue'),
    },
    {
      path: '/onboarding',
      name: 'onboarding',
      component: () => import('@/views/Onboarding.vue'),
    },
    {
      path: '/level',
      name: 'level',
      component: () => import('@/views/YourLevel.vue'),
    },
    {
      path: '/topics/:slug',
      name: 'topic',
      component: () => import('@/views/TopicPage.vue'),
      props: true,
    },
    {
      path: '/courses/go-smtp/:courseId?/:exerciseId?',
      name: 'smtp-courses',
      component: () => import('@/views/SmtpCourses.vue'),
    },
    {
      path: '/mentors',
      name: 'mentors',
      component: () => import('@/views/Mentors.vue'),
    },
    {
      path: '/mentors/:mentorId/:courseId/:lessonId',
      name: 'mentor-lesson',
      component: () => import('@/views/MentorLesson.vue'),
      props: true,
    },
  ],
  scrollBehavior(to) {
    if (to.hash) {
      if (document.querySelector(to.hash)) {
        return { el: to.hash, behavior: 'smooth' };
      }
      return false;
    }
    return { top: 0 };
  },
});

/* First visit opens the onboarding instead of the dashboard (?home skips it). */
router.beforeEach((to) => {
  if (to.name !== 'dashboard' || 'home' in to.query || typeof localStorage === 'undefined') return;
  try {
    const ob = JSON.parse(localStorage.getItem('la.onboarding') ?? 'null');
    if (!ob?.done && !localStorage.getItem('la.targetGaps')) return { name: 'welcome' };
  } catch {
    return { name: 'welcome' };
  }
});

export default router;
