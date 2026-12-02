# Registry Desk

Registry Desk checks the format of Indian company and LLP identifiers and decodes fields carried by the identifier. It runs entirely in the browser.

## Run and test

Start any static server in the repository root, for example:

    python -m http.server 8000 --bind 127.0.0.1

Then visit http://127.0.0.1:8000. Run the parser tests with:

    npm test

There are no runtime dependencies. Vercel can serve the repository as a static project with no install or build.

## Design choices

- Keep the input and results next to each other on desktop, and present labeled result cards on phones.
- Keep original line numbers, skip blank lines, and disclose when lowercase is normalized.
- Report each independent field error on an otherwise length-aligned CIN. For a short or long CIN, show the length error instead of interpreting potentially shifted positions.
- Paginate the visible results, with filtering and CSV export for the whole checked batch. Exactly 500 nonempty lines are allowed per check.
- Treat an LLPIN as an alphanumeric sequence. Its state and incorporation year require registry data. Listing status does not apply here.

## Validation scope and sources

The checker verifies structure and known state and ownership codes. An unrecognized code needs review against the register. It does not verify issuance, current status, or the accuracy of the underlying registry record. Industry and registration numbers are checked for digit count only. Some historical state aliases are accepted because identifiers can contain older region codes.

- [Ministry of Statistics and Programme Implementation, ASI instructions](https://mospi.gov.in/sites/default/files/publication_reports/Instruction.pdf#page=4) for the CIN segments and ownership codes.
- [Ministry of Corporate Affairs, historical Bengaluru register list](https://www.mca.gov.in/Ministry/pdf/ListCompSTK6Banglore_20042018.pdf#page=7) for an example of an OPC code.
- [Ministry of Corporate Affairs, LLP Form 3 FAQ](https://www.mca.gov.in/content/dam/mca/pdf/Revised-Filing-Steps-and-FAQs-of-Form-3-LLP-20230607.pdf#page=4) and [2009 LLP register list](https://www.mca.gov.in/Ministry/pdf/List%20of%20LLPs-2009.pdf#page=1) for LLPIN structure examples.
- [Ministry of Corporate Affairs, entity search](https://www.mca.gov.in/content/mca/global/en/mca/fo-llp-services/findCinFinalSingleCom.html) for registry verification.
