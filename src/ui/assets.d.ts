declare module "*.webp" {
  const src: string
  export default src
}

declare module "*.svg" {
  const raw: string
  export default raw
}

declare module "*.svg?raw" {
  const raw: string
  export default raw
}
