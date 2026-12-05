import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'dashboard',
      component: () => import('@/views/Dashboard.vue'),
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
      path: '/mentors',
      name: 'mentors',
      component: () => import('@/views/Mentors.vue'),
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

export default router;
