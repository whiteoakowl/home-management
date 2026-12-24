// pdfmake's browser builds ship without types; only what the recipe PDF uses.
declare module "pdfmake/build/pdfmake" {
  const pdfMake: {
    addVirtualFileSystem: (vfs: Record<string, string>) => void;
    createPdf: (doc: unknown) => { download: (fileName?: string) => Promise<void>; getBlob: () => Promise<Blob> };
  };
  export default pdfMake;
}
declare module "pdfmake/build/vfs_fonts" {
  const vfs: Record<string, string>;
  export default vfs;
}
