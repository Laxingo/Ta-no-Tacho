import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "");
    const direct = (target) => ({
        target,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/(users|recipes|reviews|meal-plans)/, ""),
    });
    const proxy = {};
    for (const [service, variable] of Object.entries({
        users: "USERS_SERVICE_URL",
        recipes: "RECIPES_SERVICE_URL",
        reviews: "REVIEWS_SERVICE_URL",
        "meal-plans": "MEAL_PLANS_SERVICE_URL",
    })) {
        proxy["/api/" + service] = env[variable]
            ? direct(env[variable])
            : { target: env.GATEWAY_URL || "http://127.0.0.1:8080", changeOrigin: true };
    }
    return {
        plugins: [vue()],
        server: { port: 5173, strictPort: true, proxy },
        preview: { port: 5173, proxy },
    };
});
