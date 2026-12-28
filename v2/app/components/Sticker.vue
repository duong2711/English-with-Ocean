<script setup lang="ts">
defineProps<{ kind: string }>()
</script>
<template>
  <svg viewBox="0 0 140 110" aria-hidden="true" class="sticker">
    <ellipse cx="76" cy="98" rx="52" ry="5" fill="#4d3667" opacity=".12" />
    <path
      v-if="!['house', 'cat', 'fire'].includes(kind)"
      d="M22 13l3 8 8 3-8 3-3 9-3-9-8-3 8-3zM119 6l2 5 6 2-6 2-2 6-2-6-6-2 6-2z"
      fill="#ffc542"
    />
    <g v-if="kind === 'house'">
      <path fill="#fcfcf8" d="M20 50L63 12l44 38v48H20z" />
      <path fill="#f37e46" d="M2 51L63 2l60 49h-16L63 18 20 51z" />
      <path fill="#ffbb50" d="M37 58h25v40H37z" />
      <path fill="#71b2d5" d="M73 51h19v21H73z" />
      <path fill="#489c6d" d="M113 78Q89 68 98 56q12 3 15 16 4-21 19-20 6 12-15 26z" />
      <path fill="#c57b4a" d="M100 76h29l-5 23h-19z" />
    </g>
    <g v-else-if="kind === 'mic'" transform="rotate(10 72 55)">
      <path
        stroke="#3975aa"
        stroke-width="8"
        stroke-linecap="round"
        fill="none"
        d="M70 71v20m-18 1h36M39 39v6a31 31 0 0 0 62 0v-6"
      />
      <rect x="48" y="2" width="44" height="63" rx="22" fill="#4686bf" />
      <rect x="48" y="2" width="40" height="58" rx="20" fill="#fffdf6" />
      <path d="M50 20h10m-12 8h12m-12 8h12m18-16h9m-9 8h10m-10 8h10" stroke="#85bacf" stroke-width="4" />
      <rect x="61" y="45" width="14" height="6" rx="3" fill="#fa8764" />
      <path
        d="M8 47v9m8-15v21m8-26v32m89-34v25m8-33v41m8-30v18"
        stroke="#e77c52"
        stroke-linecap="round"
        stroke-width="4"
      />
    </g>
    <g v-else-if="kind === 'cards'">
      <rect x="27" y="29" width="63" height="74" rx="6" fill="#efab7b" transform="rotate(-21 59 60)" />
      <rect x="33" y="20" width="68" height="81" rx="6" fill="#a18adc" transform="rotate(-8 72 65)" />
      <g transform="rotate(12 82 60)">
        <rect x="48" y="17" width="65" height="85" rx="5" fill="#7664bc" />
        <rect x="48" y="14" width="65" height="84" rx="5" fill="#fffcf3" />
        <path stroke="#7159a7" stroke-width="6" d="M58 36h38" />
        <path stroke="#c1afd9" stroke-width="4" d="M58 48h43m-43 9h35" />
        <circle cx="99" cy="83" r="8" fill="#edbd43" />
        <path d="M65 9h32v12H65z" fill="#f0cda5" />
      </g>
    </g>
    <g v-else-if="kind === 'check'" transform="rotate(-5 70 60)">
      <path d="M23 18h84v86H23z" fill="#cf9474" />
      <path fill="#fffdf7" d="M23 14h84v87H23z" />
      <path d="M44 8h38v12H44z" fill="#f5ca9f" />
      <path
        d="M34 30h11v10H34zm0 20h11v10H34zm0 20h11v10H34z"
        fill="none"
        stroke="#9b5e39"
        stroke-width="2"
      />
      <path d="M33 32l6 6 11-16" fill="none" stroke="#439264" stroke-width="4" />
      <path stroke="#805437" stroke-width="5" d="M54 35h40m-40 20h32m-32 20h23" />
      <path stroke="#eab448" stroke-width="9" opacity=".65" d="M52 56h43" />
      <path stroke="#c2bcb0" stroke-width="2" d="M32 89h62" />
      <g transform="rotate(48 106 70)">
        <path fill="#d57437" d="M100 41h13v49l-6 10-7-10z" />
        <path stroke="#ffbb52" stroke-width="6" d="M103 43v46" />
        <path fill="#ee8e90" d="M100 35h13v10h-13z" />
        <path fill="#333" d="M104 95h6l-3 6z" />
      </g>
    </g>
    <g v-else-if="kind === 'audio'">
      <path d="M19 66V56a51 51 0 0 1 102 0v10" fill="none" stroke="#826237" stroke-width="12" />
      <path
        d="M27 35Q67-19 113 35"
        fill="none"
        stroke="#f6ca61"
        stroke-linecap="round"
        stroke-width="14"
      />
      <g
        v-for="flip in [false, true]"
        :key="String(flip)"
        :transform="flip ? 'translate(140 0) scale(-1 1)' : ''"
      >
        <rect x="8" y="51" width="31" height="44" rx="13" fill="#efd095" />
        <rect x="22" y="45" width="19" height="55" rx="8" fill="#785a40" />
        <rect x="29" y="46" width="10" height="52" rx="5" fill="#96784d" />
      </g>
      <path
        stroke="#c68731"
        stroke-width="5"
        stroke-linecap="round"
        d="M52 64v10m9-19v27m9-35v44m9-36v27m9-18v10"
      />
    </g>
    <g v-else-if="kind === 'book'">
      <path fill="#428561" d="M6 27h128v72H6z" />
      <path fill="#fff9e7" d="M12 20q30-8 58 6 26-14 58-6v74q-29-6-58 4-25-10-58-4z" />
      <path stroke="#b7ae96" stroke-width="2" d="M70 26v72" />
      <path stroke="#74977a" stroke-width="5" d="M21 35h28m30 0h35" />
      <path
        stroke="#b8bea8"
        stroke-width="3"
        d="M21 48h37m-37 8h39m-39 8h32m-32 8h39m19-24h39m-39 8h31m-31 8h37m-37 8h29"
      />
      <path d="M104 16h10v89l-5-6-5 6z" fill="#db6688" />
    </g>
    <g v-else-if="kind === 'film'" transform="rotate(-5 70 56)">
      <rect x="9" y="19" width="109" height="73" rx="4" fill="#61213e" />
      <path fill="#e78cac" d="M15 34h97v42H15z" />
      <path stroke-dasharray="7 8" stroke="#fff2e7" stroke-width="6" d="M16 26h96M16 84h96" />
      <circle cx="62" cy="55" r="14" fill="#fff9ed" />
      <path d="M58 47l12 8-12 8z" fill="#ba4165" />
      <g transform="rotate(18 104 85)">
        <path fill="#ea8e65" d="M91 72h43v28H91z" />
        <path stroke="#9b4151" stroke-width="5" d="M95 80h20" />
        <path stroke="#ffe4aa" stroke-dasharray="3 3" stroke-width="2" d="M121 72v28" />
      </g>
    </g>
    <g v-else-if="kind === 'map'">
      <path fill="#fcf9eb" d="M7 22l42-10 41 10 42-10v80l-42 10-41-11-42 10z" />
      <path fill="#bdddf0" d="M49 12l41 10v80L49 91z" />
      <path fill="#8fc3e1" d="M90 22l42-10v80l-42 10z" />
      <path fill="#8dc7a3" d="M10 78l14-10 16 14-12 10-15 1zm46-58l24 8-17 12z" />
      <path
        fill="none"
        stroke="#336e9b"
        stroke-width="3"
        stroke-dasharray="5 4"
        d="M17 40q34 37 51 13t22 15q6 24 24-14"
      />
      <circle cx="17" cy="40" r="5" fill="#336e9b" />
      <path fill="#d34a33" d="M113 57c-33-40 32-41 0 0" />
      <circle cx="113" cy="38" r="4" fill="#fff" />
    </g>
    <g v-else-if="kind === 'gift'">
      <path fill="#e6ad3b" d="M20 41h100v57H20z" />
      <path fill="#ffcf6d" d="M12 33h116v23H12z" />
      <path
        d="M71 31C15-25 10 43 70 35c55-60 60 7 0 0v62"
        fill="none"
        stroke="#cf5269"
        stroke-width="13"
      />
    </g>
    <g v-else-if="kind === 'cat'" stroke-linejoin="round">
      <path
        d="M19 55L17 9 50 24q22-6 40 0l32-15-2 46q14 47-50 48T19 55"
        fill="#ffc68a"
        stroke="#fff"
        stroke-width="10"
      />
      <path fill="#bb6946" d="M26 24l15 8-14 13zm88 0l-14 8 13 13zM54 24l5 13 5-15m12 0l6 15 4-14" />
      <ellipse cx="70" cy="79" rx="31" ry="20" fill="#fff5de" />
      <path
        d="M36 60q8-12 16 0m36 0q8-12 16 0M57 78q6 9 13 0 7 9 13 0"
        stroke="#403238"
        fill="none"
        stroke-linecap="round"
        stroke-width="5"
      />
      <path d="M62 69h16l-8 8z" fill="#663539" />
      <path stroke="#ed8761" stroke-width="6" d="M31 72h13m52 0h13" />
    </g>
  </svg>
</template>
