// Set "portal" for the GameDistribution submission build, "own" for your website.
window.INVASION_SETTINGS = Object.freeze({
  edition: "own",
  adMode: "demo", // "demo", "off", or "gd" (portal only, requires gameId)
  gameId: "",
  adEveryPhases: 2,
  adMinGameplayMs: 60000,
  projectUrl: "", // future Guerreros del Olimpo URL, HTTPS only
  productionHost: "", // Set the exact hostname of the deployed minigame
  goatcounterEndpoint: "",
  showPublicCounter: true
});
