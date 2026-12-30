export class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}
export async function request(service, path, { method = "GET", body, token } = {}) {
    let response;
    try {
        response = await fetch("/api/" + service + path, {
            method,
            headers: {
                ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
                ...(token ? { Authorization: "Bearer " + token } : {}),
            },
            ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
            signal: AbortSignal.timeout(6000),
        });
    } catch {
        throw new ApiError("Não foi possível contactar o serviço. Confirma que está a correr.", 0);
    }
    let data;
    if (response.status !== 204) {
        try {
            data = await response.json();
        } catch {
            data = null;
        }
    }
    if (!response.ok)
        throw new ApiError(
            data?.message || "O serviço não está disponível. Tenta novamente.",
            response.status,
        );
    if (response.status !== 204 && data === null)
        throw new ApiError("Resposta inválida do serviço.", 502);
    return data;
}
const idPath = (id) => encodeURIComponent(id);
const planPath = (id) => "/meal-plans/" + idPath(id);
export const api = {
    reviews: (recipeId) => request("reviews", "/reviews?recipeId=" + idPath(recipeId)),
    saveReview: (recipeId, body, token, id) =>
        request("reviews", "/reviews" + (id ? "/" + idPath(id) : ""), {
            method: id ? "PUT" : "POST",
            body: id ? body : { ...body, recipeId: Number(recipeId) },
            token,
        }),
    deleteReview: (id, token) =>
        request("reviews", "/reviews/" + idPath(id), { method: "DELETE", token }),
    plans: (token) => request("meal-plans", "/meal-plans", { token }),
    plan: (id, token) => request("meal-plans", planPath(id), { token }),
    savePlan: (body, token, id) =>
        request("meal-plans", id ? planPath(id) : "/meal-plans", {
            method: id ? "PUT" : "POST",
            body,
            token,
        }),
    deletePlan: (id, token) => request("meal-plans", planPath(id), { method: "DELETE", token }),
    savePlanItem: (id, body, token, itemId) =>
        request("meal-plans", planPath(id) + "/items" + (itemId ? "/" + idPath(itemId) : ""), {
            method: itemId ? "PUT" : "POST",
            body,
            token,
        }),
    deletePlanItem: (id, itemId, token) =>
        request("meal-plans", planPath(id) + "/items/" + idPath(itemId), {
            method: "DELETE",
            token,
        }),
    shoppingList: (id, token) => request("meal-plans", planPath(id) + "/shopping-list", { token }),
    recipes: () => request("recipes", "/recipes"),
    login: (body) => request("users", "/auth/login", { method: "POST", body }),
    register: (body) => request("users", "/auth/register", { method: "POST", body }),
    profile: (token) => request("users", "/users/me", { token }),
    updateProfile: (body, token) => request("users", "/users/me", { method: "PATCH", body, token }),
    deleteProfile: (token) => request("users", "/users/me", { method: "DELETE", token }),
    saveRecipe: (body, token, id) =>
        request("recipes", "/recipes" + (id ? "/" + encodeURIComponent(id) : ""), {
            method: id ? "PATCH" : "POST",
            body,
            token,
        }),
    deleteRecipe: (id, token) =>
        request("recipes", "/recipes/" + encodeURIComponent(id), { method: "DELETE", token }),
};
