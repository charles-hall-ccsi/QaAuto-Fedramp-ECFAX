
const { odiff, compareTiffDefaultConfig } = require('../../helpers/common_libs');

describe.skip("Compare TIFF Tests in Mocha + Chai *pdf*", () => {
    it("C1234 Should be able to compare tiff", async () => {

        //  const mask = {ignoreRegions: [{x0: 35, y0: 70, x1: 145, y1: 95}]};
        //  compareTiffDefaultConfig.push(mask);

        const { match, reason, diffCount, diffPercentage } = await odiff.compare(
            `${process.cwd()  }/common/datasource/tiffData/actualTiff.tiff`,
            `${process.cwd()  }/common/datasource/tiffData/expectedTiff.tiff`,
            `${process.cwd()  }/common/datasource/tiffData/differenceTiff.tiff`,
            compareTiffDefaultConfig
          );

        console.log(match, reason, diffCount, diffPercentage);
    });

    it("C1235 Should be able to detect different tiff", async () => {
        const { match, reason, diffCount, diffPercentage } = await odiff.compare(
            `${process.cwd()  }/common/datasource/tiffData/actualTiff.tiff`,
            `${process.cwd()  }/common/datasource/tiffData/differentTiff.tiff`,
            `${process.cwd()  }/common/datasource/tiffData/differenceTiff.tiff`,
            compareTiffDefaultConfig
          );

          console.log(match, reason, diffCount, diffPercentage);
    });


});
