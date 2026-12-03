/* eslint-disable no-await-in-loop */
/* eslint-disable no-underscore-dangle */
/**
 * Import required packages
* */

const { odiff, compareTiffDefaultConfig, assert, sharp,fs, ComparePdf, comparePdfDefaultConfig} = require('../../helpers/common_libs/index')


/**
 * Description: Send File > PDF > Compare images, Validate Inbound Logs
 * Testrail IDs: C54383, C54090, C53504, C53505, C53506, C53507, C53508, C53509, C53510, C53511, C53503, C63671
 * JIRA IDs: TFF-3984, TFF-3980, TFF-3988, TFF-3979, TFF-3981
* */

const sharpTiffToPng = async function comp1(fileTiff, numberOfPages) {
    let pageAt = numberOfPages - 1
    const pngFileInitialName = `${fileTiff.split('.')[0]}`;

    console.log(pngFileInitialName)
    for (pageAt; pageAt >= 0; pageAt -= 1)
        sharp(fileTiff, { page: pageAt }).toFile(`${pngFileInitialName}_${pageAt}.jpg`, (err, info) => {
            if (err) {
                console.log(err)
            } else {
                console.log(info)
            }
        }
        );
}



const tiffCompare = async function comp2(actualJpgRootName, actualTiffNumberOfPages, expectedJpgRootName, expectedTiffNumberOfPages, differenceJpgRootName, actualTiffFileName) {
    
    let pageAt = 0
    for (pageAt; pageAt < actualTiffNumberOfPages; pageAt += 1) {
        const { match, reason, diffCount, diffPercentage } = await odiff.compare(
            `${actualJpgRootName}_${pageAt}.jpg`,
            `${expectedJpgRootName}_${pageAt}.jpg`,
            `${differenceJpgRootName}_${actualTiffFileName.split('.')[0]}_${pageAt}.png`,
            compareTiffDefaultConfig
        );
        console.log(match, reason, diffCount, diffPercentage);
    }
}

describe('check for TIFF/PDF file differences *functional* ', () => {
    it("muffler", async () => {
        const actualTiffLocation = `${process.cwd()}/helpers/datasources/Baseline/TIFF/`;
        const actualTiffFileName = "Baseline_Sendfile_TIFF_No_Margin.tiff";
        const actualTiff = `${actualTiffLocation}${actualTiffFileName}`
        const actualTiffNumberOfPages = 2;

        const expectedTiffLocation = `${process.cwd()}/helpers/datasources/Baseline/TIFF/`;
        const expectedTiffFileName = "Baseline_Sendfile_TIFF_Short_Length.tiff";
        const expectedTiff = `${expectedTiffLocation}${expectedTiffFileName}`
        const expectedTiffNumberOfPages = 2;

        const actualJpgRootName = `${actualTiff.split('.')[0]}`;
        const expectedJpgRootName = `${expectedTiff.split('.')[0]}`;
        const differenceJpgRootName = `${process.cwd()}/helpers/datasources/DIFFERENCE/`;

        await sharpTiffToPng(actualTiff, actualTiffNumberOfPages)
        await sharpTiffToPng(expectedTiff, expectedTiffNumberOfPages)

        setTimeout(async () => {
            if (fs.existsSync(`${actualJpgRootName}_${actualTiffNumberOfPages - 1}.jpg`)) {
                await tiffCompare(actualJpgRootName, actualTiffNumberOfPages, expectedJpgRootName, expectedTiffNumberOfPages, differenceJpgRootName, actualTiffFileName)
            }
        }, 10000);
    })

    it("abcdef", async () => {
        const actualPDF = `Actual_Sendfile_005Pages.pdf`
        const expectedPDF = `Baseline_Sendfile_PDF_005Pages.pdf`

        const comparisonResults = await new ComparePdf(comparePdfDefaultConfig)
              .actualPdfFile(actualPDF)
              .baselinePdfFile(expectedPDF)
              .compare()

        console.log(`The test is complete: ${JSON.stringify(comparisonResults)}`)

    })

    it("C1234 Should be able to compare pdfs by image ", async () => {
        const actualPDF = `Actual_Sendfile_PDF_005Pages.pdf`
        const expectedPDF = `Baseline_Sendfile_PDF_005Pages.pdf`
        let threshold = 0

        const comparisonResults = await new ComparePdf(comparePdfDefaultConfig)
            .actualPdfFile(actualPDF)
            .baselinePdfFile(expectedPDF)
            .compare();

        console.log(comparisonResults)
        // assert.equal(comparisonResults.status, "passed", `Actual comparisonResults status is ${comparisonResults.status}`)
        for (let i = 0; i < comparisonResults.details.length; i+=1){
            console.log(comparisonResults.details[i].numDiffPixels)
            if(i===0){
                threshold = 4000
            }
            else { 
                threshold = 500
            }
            assert.isBelow(comparisonResults.details[i].numDiffPixels, threshold, `Difference pixels is more on page ${i}`)
        }

    });

    it("C3214 Should be able to compare pdfs by base64", async () => {
        const comparisonResults = await new ComparePdf(comparePdfDefaultConfig)
            .actualPdfFile("actualPdf.pdf")
            .baselinePdfFile("baselinePdf.pdf")
            .compare("byBase64");

        assert.equal(comparisonResults.status, "passed", `Actual comparisonResults status is ${comparisonResults.status}`)
    });

    it("C4344 Should be able to verify same PDFs with Masks", async () => {
        const comparisonResults = await new ComparePdf(comparePdfDefaultConfig)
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

        const comparisonResults = await new ComparePdf(comparePdfDefaultConfig)
            .actualPdfFile("actualPdf.pdf")
            .baselinePdfFile("baselinePdf.pdf")
            .addMasks(masks)
            .compare("byImage");

        assert.equal(comparisonResults.status, "failed", `Actual comparisonResults status is ${comparisonResults.status}`)
        assert.equal(comparisonResults.message, "maskedNotSame.pdf is not the bingo same as baseline.pdf compared by their images.", `Actual comparisonResults message is ${comparisonResults.message}`);

    });
    

})