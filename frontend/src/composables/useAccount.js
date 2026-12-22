import { computed, reactive, ref } from "vue";
import { api } from "../lib/api.js";
import { splitTags } from "../lib/form.js";

export function useAccount({ dialog, error, saving, openDialog, toast }) {
    function readSession() {
        try {
            return JSON.parse(sessionStorage.getItem("tacho.session") || "null");
        } catch {
            return null;
        }
    }
    const authentication = ref(readSession());
    function saveSession(value) {
        authentication.value = value;
        try {
            if (value) sessionStorage.setItem("tacho.session", JSON.stringify(value));
            else sessionStorage.removeItem("tacho.session");
        } catch {}
    }
    const user = computed(() => authentication.value?.user);
    const authMode = ref("login");
    const authForm = reactive({ name: "", email: "", password: "" });
    const profileForm = reactive({ name: "", email: "", preferences: "", restrictions: "" });

    function fillProfile(profile) {
        profileForm.name = profile.name;
        profileForm.email = profile.email;
        profileForm.preferences = (profile.preferences || []).join(", ");
        profileForm.restrictions = (profile.restrictions || []).join(", ");
    }

    function openAccount() {
        if (user.value) {
            fillProfile(user.value);
            openDialog("profile");
            refreshProfile();
        } else {
            authMode.value = "login";
            authForm.password = "";
            openDialog("auth");
        }
    }
    async function submitAuth() {
        saving.value = true;
        error.value = "";
        try {
            if (authMode.value === "register") {
                await api.register({
                    name: authForm.name,
                    email: authForm.email,
                    password: authForm.password
                });
            }
            const result = await api.login({ email: authForm.email, password: authForm.password });
            saveSession(result);
            authForm.password = "";
            dialog.value = null;
            toast("Sessão iniciada.");
        } catch (e) {
            error.value = e.message;
        } finally {
            saving.value = false;
        }
    }
    function signOut() {
        saveSession(null);
        dialog.value = null;
        toast("Sessão terminada.");
    }
    async function refreshProfile() {
        if (!authentication.value) return;
        try {
            const profile = await api.profile(authentication.value.token);
            saveSession({ ...authentication.value, user: profile });
            if (dialog.value === "profile") fillProfile(profile);
        } catch (e) {
            if (e.status === 401) {
                saveSession(null);
                if (dialog.value === "profile") openAccount();
            } else if (dialog.value === "profile") error.value = e.message;
        }
    }
    async function updateProfile() {
        saving.value = true;
        error.value = "";
        try {
            const profile = await api.updateProfile(
                {
                    name: profileForm.name,
                    email: profileForm.email,
                    preferences: splitTags(profileForm.preferences),
                    restrictions: splitTags(profileForm.restrictions)
                },
                authentication.value.token
            );
            saveSession({ ...authentication.value, user: profile });
            dialog.value = null;
            toast("Perfil atualizado.");
        } catch (e) {
            error.value = e.message;
        } finally {
            saving.value = false;
        }
    }
    async function deleteProfile() {
        if (!window.confirm("Eliminar a tua conta? Esta ação não pode ser desfeita.")) return;
        saving.value = true;
        error.value = "";
        try {
            await api.deleteProfile(authentication.value.token);
            signOut();
            toast("Conta eliminada.");
        } catch (e) {
            error.value = e.message;
        } finally {
            saving.value = false;
        }
    }

    return {
        authentication,
        user,
        authMode,
        authForm,
        profileForm,
        openAccount,
        submitAuth,
        signOut,
        refreshProfile,
        updateProfile,
        deleteProfile
    };
}
