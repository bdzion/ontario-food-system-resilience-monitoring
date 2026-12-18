// Decorative Ontario farm scene. Paths scale with the opening spread.
export const fields = `<svg class="landscape" aria-hidden="true" viewBox="0 0 580 118" fill="none">
  <circle cx="436" cy="51" r="38" fill="#e9b751"/>
  <path d="M0 73Q104 70 161 62T294 68Q400 42 462 56L580 45V117H0Z" fill="#b1cec5"/>
  <path d="M0 92Q95 68 161 80T303 77Q423 61 580 69V118H0Z" fill="#608e79"/>
  <g stroke="#194e43" stroke-width="2" stroke-linejoin="round">
    <path d="M304 80V32Q313 17 323 32V79Z" fill="#fcf6df"/><path d="M304 32H323M310 35V69M317 35V69"/>
    <path d="M222 81V51L244 30H289L304 55V81Z" fill="#f3e8c9"/>
    <path d="M219 54L229 37L244 29H289L300 38L309 54H267L258 38L244 29" fill="#194e43"/>
    <path d="M244 30L267 54V80H220V54Z" fill="#b65f37"/>
    <path d="M234 82V60H254V82M234 60L254 82M254 60L234 82" stroke="#fbf1db"/>
    <path d="M280 61H290V70H280ZM239 44H249V51H239Z" fill="#194e43"/>
    ${[67,85,110,344,364,495,518].map((x,i)=>`<g transform="translate(${x} ${83-i*2})"><path d="M0 0V-21"/><path d="M-8 -9Q-11 -15 0 -${26+(i%3)*6}Q14 -8 5 -7Z" fill="#194e43"/></g>`).join("")}
  </g>
  <path d="M0 92Q178 61 421 94L580 118H0Z" fill="#dfbf72"/>
  <path d="M580 75Q373 71 173 118H580Z" fill="#245b50"/>
  <path d="M0 105Q137 72 258 82M39 118Q163 78 286 83M110 118Q209 83 304 86" stroke="#a7762f" stroke-width="2"/>
  <path d="M232 118Q377 81 545 76M304 118Q440 85 580 83M409 118Q507 95 580 94M515 118L580 107" stroke="#a2bf91" stroke-width="3"/>
</svg>`;
