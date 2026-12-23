import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';

// 정적 생성 전용. 배포처(Cloudflare Pages/GitHub Pages)와 도메인이 정해지면
// site 와 base 를 여기에 설정한다. 데이터는 public/data/*.json 을 fetch 한다.
export default defineConfig({
  output: 'static',
  integrations: [vue()],
});
