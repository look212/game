import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';

// 정적 생성 전용. 배포 환경에서 SITE_URL/BASE_PATH로 site/base를 주입한다.
// GitHub Pages 미리보기: SITE_URL=https://look212.github.io BASE_PATH=/game/
export default defineConfig({
  output: 'static',
  integrations: [vue()],
  site: process.env.SITE_URL || undefined,
  base: process.env.BASE_PATH || '/',
});
