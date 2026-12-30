<script setup>
import pot from "../assets/figma/H01-imgSmilingSaucepan.svg";
import profile from "../assets/figma/H01-imgSmilingSaucepan1.svg";
import tomato from "../assets/figma/H01-imgTomatoCrown1.svg";
import bowl from "../assets/figma/H01-imgSaucepan1.svg";
import greenTomato from "../assets/figma/H01-imgTomatoCrown.svg";
import greenBowl from "../assets/figma/H01-imgSaucepan.svg";
import bookLeft from "../assets/figma/H01-imgLeftRecipePage.svg";
import bookRight from "../assets/figma/H01-imgRightRecipePage.svg";
import steam from "../assets/figma/H01-imgSteam.svg";
import clock from "../assets/figma/E01-imgSaucepanClock.svg";
import authBookLeft from "../assets/figma/A03-imgLeftRecipePage.svg";
import authBookRight from "../assets/figma/A03-imgRightRecipePage.svg";
import authSteam from "../assets/figma/A03-imgSteam.svg";
import conversationPot from "../assets/figma/A04-imgPotConversation.svg";
import conversationLid from "../assets/figma/A04-imgLidConversation.svg";
import conversationLeft from "../assets/figma/A04-imgLeftHandle.svg";
import conversationRight from "../assets/figma/A04-imgRightHandle.svg";
defineProps({ name: String });
</script>
<template>
    <span class="figma-icon" :class="'figma-' + name" aria-hidden="true">
        <img v-if="name === 'home'" :src="pot" alt="" />
        <img v-else-if="name === 'profile'" :src="profile" alt="" />
        <img v-else-if="name === 'clock'" :src="clock" alt="" />
        <template v-else-if="name === 'explore' || name === 'ingredients'">
            <img :src="name === 'ingredients' ? greenTomato : tomato" alt="" class="tomato-top" />
            <img :src="name === 'ingredients' ? greenBowl : bowl" alt="" class="tomato-bottom" />
        </template>
        <template v-else-if="name === 'register'">
            <img :src="conversationPot" alt="" class="conversation-pot" />
            <img :src="conversationLid" alt="" class="conversation-lid" />
            <img :src="conversationLeft" alt="" class="conversation-left" />
            <img :src="conversationRight" alt="" class="conversation-right" />
        </template>
        <template v-else-if="name === 'login'">
            <img :src="authBookLeft" alt="" class="book-left" />
            <img :src="authBookRight" alt="" class="book-right" />
            <img :src="authSteam" alt="" class="book-steam" />
        </template>
        <template v-else>
            <img :src="bookLeft" alt="" class="book-left" />
            <img :src="bookRight" alt="" class="book-right" />
            <img :src="steam" alt="" class="book-steam" />
        </template>
    </span>
</template>
