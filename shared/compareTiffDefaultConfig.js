module.exports = {
    /** Do not compare images and produce output if images layout is different. */
    failOnLayoutDiff: true,
    /** Color used to highlight different pixels in the output (in hex format e.g. #cd2cc9). */
    diffColor: '#cd2cc9',
    /** Output full diff image. */
    outputDiffMask: false,
    /** Return { match: false, reason: '...' } instead of throwing error if file is missing. */
    noFailOnFsErrors: true,
    /** Color difference threshold (from 0 to 1). Less more precise. */
    threshold: 0,
    /** If this is true, antialiased pixels are not counted to the diff of an image */
    antialiasing: false,
    /** An array of regions to ignore in the diff. */
    // ignoreRegions: [
    //     {  y1: 2120, x1: 800, y2: 2149, x2: 1010 }   // to ignore date in fax footers
    // ]
}
