/* The Ossuary: every piece minted, in mint order. The first is laid at the bottom of the wall, and the wall
   fills upward, left to right, to at most 666 places.

   To add a piece, append a line with its inscription id. `n` (the edition, "The Ossuary #n"), `height` (the block it
   was minted in) and `number` (the inscription number) are optional: the page asks ordinals.com for what is missing.
   `holder` is the X handle of who first collected it (without the @), or null when unknown: shown in its close-up, linked to x.com.
   It can be changed here at any time, no build needed. Everything else (the face, the skull, the state it is in today)
   comes from the inscription itself (run node _build/build_ossuary.mjs after adding a piece). */
window.OSSUARY_MINTED = [
    { id: '3b3b2a6b3aa74567de24523e5bae0e11528f49aac95a5bc2007184360487d9f5i0', n: 1, height: 974037, number: 127798331, holder: 'CryptoProwess' },
    { id: '3188963476ceae8243ad4707ee9f84e3b12e3c72a8a56a4467cc647a766486aci0', n: 2, height: 974131, number: 127801437, holder: null },
    { id: '306023e8bae2604d6b77f0ace91359a40cec4a4c79aaead4a7dcabcf0608c74fi0', n: 3, height: 974455, number: 127818134, holder: 'srclod' },
    { id: '052f702f5731a0b089f300693a6e79bc7d06c8a4c432ef6a1f1d82e74e97e46bi0', n: 4, height: 976897, number: 127952514, holder: 'Emilmto' },
    { id: 'aaecbd008af2e8c919e8b212e93407c20921d2cec55db82c01c947a6263c92aai0', n: 5, height: 977416, number: 128065859, holder: 'Emilmto' },
    { id: 'f247789001be5ddd63ecb45452395993be960018b89f1eb9c60a507fafc096b9i0', n: 6, height: 977701, number: 128084029, holder: 'abnrml888' },
    { id: '0097c7affb4616102becf00c42f4da5bb92538a2aa5329c9ef65569d678092b6i0', n: 7, height: 977955, number: 128097506, holder: 'abnrml888' },
    { id: 'e31b5f6edbf29d0d3c0daca7bb4c4720f7dc021dd504a4d616a845f5acee97a9i0', n: 8, height: 977997, number: 128098816, holder: 'BaseChain' },
    { id: '497c56acf449d8c5ce01ab78e240a8e219e93c2b288921d8ee50431fe4a649d6i0', n: 9, height: 978019, number: 128099453, holder: 'DragonHealer_' },
    { id: '554c23ec750896fb8e3b33df5947b141a2d875a441df6486c8d02f8a1155dd84i0', n: 10, height: 978105, number: 128102249, holder: 'CreatorBitcoin' },
    { id: 'f3a099350c3deb91720575b54030a632f9f26c1e6295c9cabde5f8a7fa1ec197i0', n: 11, height: 978221, number: 128105232, holder: 'abnrml888' },
    { id: '723989005cd309ccd823842a55f7b6673ae4363d0b8ae71c6765e34f3b4ad4b7i0', n: 12, height: 978278, number: 128107024, holder: 'BudSnob' },
    { id: '40ba93cff940bcf703d9ec9b3ff49edefc2d5ed09386890ca69a1382299324adi0', n: 13, holder: 'leAkira_Ishi' },
    { id: '12363a6c992b0348dc90c92990bc6de398696527dbee01c3e357d48b36e7f537i0', n: 14, holder: 'drifters_esc' },
    { id: 'fa9401cdd0d0bbec9ce348e102809de28012d0f112b4a2b70fefe5f4635505f2i0', n: 15, holder: null },
    { id: 'b832b39eb59d8dd63b021f4c5039b5755dbeda5878b297623cc169f8b09ba002i0', n: 16, holder: 'abnrml888' },
];
