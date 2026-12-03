// Shared compare-pdf defaults (IRIS baseline). Paths resolve from process.cwd(),
// which is the module folder when run via scripts/run-module.js.
// INBOUND adds matchPageCount: true in its own comparePdfDefaultConfig.js.
module.exports = {
  paths: {
    actualPdfRootFolder: `${process.cwd()}/common/datasource/pdfData/actualPdfs`,
    baselinePdfRootFolder: `${process.cwd()}/common/datasource/pdfData/baselinePdfs`,
    actualPngRootFolder: `${process.cwd()}/common/datasource/pdfData/actualPngs`,
    baselinePngRootFolder: `${process.cwd()}/common/datasource/pdfData/baselinePngs`,
    diffPngRootFolder: `${process.cwd()}/common/datasource/pdfData/diffPngs`
  },
  settings: {
    density: 100,
    quality: 70,
    tolerance: 0,
    threshold: 0.05,
    cleanPngPaths: true
  }
};
