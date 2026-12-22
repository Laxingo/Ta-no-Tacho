import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "");
    const route = (target) => ({
        target,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/(users|recipes)/, "")
    });
    return {
        plugins: [vue()],
        server: {
            port: 5173,
            strictPort: true,
            proxy: {
                "/api/users": route(env.USERS_SERVICE_URL || "http://127.0.0.1:3001"),
                "/api/recipes": route(env.RECIPES_SERVICE_URL || "http://127.0.0.1:3002")
            }
        },
        preview: { port: 5173 }
    };
});
