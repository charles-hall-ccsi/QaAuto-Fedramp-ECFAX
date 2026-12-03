const { assert, ComparePdf, comparePdfConfig } = require('../../helpers/common_libs');

describe.skip("Compare Pdf Tests in Mocha + Chai *pdf*", () => {
    it("C1234 Should be able to compare pdfs by image", async () => {
        const comparisonResults = await new ComparePdf(comparePdfConfig)
            .actualPdfFile("actualPdf.pdf")
            .baselinePdfFile("baselinePdf.pdf")
            .compare("byImage");

        assert.equal(comparisonResults.status, "passed", `Actual comparisonResults status is ${comparisonResults.status}`)
    });

    it("C3214 Should be able to compare pdfs by base64", async () => {
        const comparisonResults = await new ComparePdf(comparePdfConfig)
            .actualPdfFile("actualPdf.pdf")
            .baselinePdfFile("baselinePdf.pdf")
            .compare("byBase64");

        assert.equal(comparisonResults.status, "passed", `Actual comparisonResults status is ${comparisonResults.status}`)
    });

    it("C4344 Should be able to verify same PDFs with Masks", async () => {
        const comparisonResults = await new ComparePdf(comparePdfConfig)
            .actualPdfFile("actualPdf.pdf")
            .baselinePdfFile("baselinePdf.pdf")
            .addMask(1, { x0: 35, y0: 70, x1: 145, y1: 95 })
            .addMask(1, { x0: 185, y0: 70, x1: 285, y1: 95 })
            .compare("byImage");

        assert.equal(comparisonResults.status, "passed", `Actual comparisonResults status is ${comparisonResults.status}`)
    });

    it("C4345 Should be able to verify different PDFs with Masks", async () => {
        const masks = [
            { pageIndex: 1, coordinates: { x0: 35, y0: 70, x1: 145, y1: 95 } },
            { pageIndex: 1, coordinates: { x0: 185, y0: 70, x1: 285, y1: 95 } }
        ];

        const comparisonResults = await new ComparePdf(comparePdfConfig)
            .actualPdfFile("actualPdf.pdf")
            .baselinePdfFile("baselinePdf.pdf")
            .addMasks(masks)
            .compare("byImage");

        assert.equal(comparisonResults.status, "failed", `Actual comparisonResults status is ${comparisonResults.status}`)
        assert.equal(comparisonResults.message, "maskedNotSame.pdf is not the same as baseline.pdf compared by their images.", `Actual comparisonResults message is ${comparisonResults.message}`);

    });
});