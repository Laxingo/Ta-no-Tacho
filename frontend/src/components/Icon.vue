<script setup>
defineProps({ name: String, size: { type: Number, default: 20 } });
const paths = {
    bookmark: "M6 4h12v17l-6-4-6 4Z",
    heart: "M20.8 8.6c0 4.4-8.8 10.4-8.8 10.4S3.2 13 3.2 8.6a4.6 4.6 0 0 1 8.8-2 4.6 4.6 0 0 1 8.8 2Z",
    share: "M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7",
    filter: "M3 6h18M6 12h12m-9 6h6",
    minus: "M5 12h14",
    star: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9Z",
    pot: "M4 10h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-7ZM2 12h2m16 0h2M3 7h18M10 7V5a2 2 0 0 1 4 0v2",
    search: "M21 21l-5-5m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
    plus: "M12 5v14M5 12h14",
    clock: "M12 8v5l3 2m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    people: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-3.9M14 3.2a4 4 0 0 1 0 7.6M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
    arrow: "M4 12h15m-6-6 6 6-6 6",
    chevron: "m9 18 6-6-6-6",
    left: "m15 18-6-6 6-6",
    close: "m6 6 12 12M18 6 6 18",
    calendar:
        "M7 3v4m10-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z",
    basket: "M3 10h18l-2 10H5l-2-10ZM8 10l4-7 4 7m-6 4v3m4-3v3",
    check: "m5 12 4 4L19 6",
    user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
    edit: "m15 5 4 4M4 20l5-1 12-12-4-4L5 15l-1 5Z",
    trash: "M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7",
    menu: "M4 6h16M4 12h16M4 18h16",
    refresh: "M20 11a8 8 0 1 0-2 6m2-12v6h-6",
    book: "M12 6a7 7 0 0 0-9-2v15a7 7 0 0 1 9 2 7 7 0 0 1 9-2V4a7 7 0 0 0-9 2Zm0 0v15",
};
</script>
<template>
    <svg
        :width="size"
        :height="size"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
    >
        <path :d="paths[name] || paths.pot" />
    </svg>
</template>
