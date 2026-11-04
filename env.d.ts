/// <reference types="vite/client" />

// Admin › Charte graphique : inventaire des styles calculé au build (plugin design-inventory, vite.config.ts).
declare module 'virtual:design-inventory' {
  const inventory: import('./src/views/adminPage/designSystem/designInventory.types').IDesignInventory
  export default inventory
}
