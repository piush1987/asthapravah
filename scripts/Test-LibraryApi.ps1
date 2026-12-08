
#requires -Version 5.1

<#
===============================================================================
ASTHAPRAVAH - LIBRARY API
MASTER TEST RUNNER + PROJECT CONTEXT + PROGRESS TRACKER
===============================================================================

PROJECT
-------
Name       : AsthaPravah
Project    : E:\Project\asthapravah
Module     : Library / Library API
Framework  : Next.js Pages Router
Language   : JavaScript
Runtime    : Node.js
Database   : JSON-based Library Store (libraryStore.json)

THIS FILE IS THE PERMANENT HANDOFF DOCUMENT FOR THIS MODULE.

PURPOSE
-------
1. Run available Library API checks from one command.
2. Record the Library architecture and business rules.
3. Preserve known completed work and test results.
4. Record pending implementation and verification work.
5. Help future ChatGPT sessions understand this module without
   confusing it with the separate Shri Hanuman Garhi project.
6. Avoid destructive tests against the actual Library Store.

RUN
---
From PowerShell:

    Set-Location "E:\Project\asthapravah"
    .\scripts\Test-LibraryApi.ps1

SAFETY
------
NEVER send real POST requests to:
- pages/api/library/collect.js
- pages/api/library/auto-publish.js
- pages/api/library/delete.js

These endpoints can modify or delete actual Library data.

Do not run AutoPublisher against real sources during routine tests.
Do not modify libraryStore.json during tests.
Do not publish books just to test eligibility.

===============================================================================
SECTION 1 - PROJECT IDENTITY AND IMPORTANT USER REQUIREMENTS
===============================================================================

This is AsthaPravah, NOT Shri Hanuman Garhi.

Library policy:
- Do not display a permission-request option.
- Do not include books that require permission.
- Do not treat metadata-only discovery as a readable book.
- Do not treat preview-only content as a complete readable book.
- Do not treat login-required, paywall, restricted or incomplete content
  as publicly readable.
- External books require verified public access and complete-book evidence.
- Internal books require valid, complete reader content.
- Download access must follow the actual validation rules.
- A book must not be shown as eligible merely because metadata exists.

Important:
The rules above are requirements to verify against production code.
This test runner must not silently alter the production implementation.

===============================================================================
SECTION 2 - LIBRARY FILE INVENTORY
===============================================================================

API ROUTES
----------
pages/api/library/index.js
    Public catalogue and homepage listing API.

pages/api/library/discover.js
    Discovery/candidate overview API.

pages/api/library/search.js
    Public catalogue search and filtering API.

pages/api/library/collect.js
    Protected import/collection endpoint.
    MUTATING: upserts records into the Library Store.

pages/api/library/auto-publish.js
    Protected automatic publishing endpoint.
    MUTATING: may discover sources and update records.

pages/api/library/delete.js
    Protected deletion endpoint.
    MUTATING: deletes a Library record.

pages/api/library/read/[id].js
    Internal reader API.
    Checks book eligibility and chapter completeness.
    Sanitizes reader HTML.

DATA
----
data/library/books.js
    Currently reported as exporting an empty array.

data/library/categories.js
    Category and language constants.

data/library/libraryConfig.js
    Library configuration and supported sources.

data/library/libraryStore.json
    Actual stored Library records.
    Earlier inspection found 192 records.
    This number is historical, NOT a fixed expected count.
    Always read the current count dynamically.

UTILITIES
---------
utils/library/libraryStore.js
    Store access and persistence.
    Full implementation still needs direct review.

utils/library/libraryHelpers.js
    Library helper functions.
    Full implementation still needs direct review.

utils/library/libraryImport.js
    Import preparation and validation.
    Full implementation still needs direct review.

utils/library/libraryValidation.js
    Validation, publication, reading and download rules.

utils/library/autoPublisher.js
    Discovery, candidate preparation and automatic publishing logic.

EXISTING TEST
-------------
temp-tests/duplicate-detection.test.mjs

This test currently contains its own duplicate identity/merge functions.
It has five reported cases:
1. Same source + same ID + same language merges.
2. Different sources remain separate.
3. Different languages remain separate.
4. Different editions remain separate.
5. Records without reliable identity are preserved.

IMPORTANT:
This existing test may not test the actual production duplicate logic.
A future task must connect duplicate tests to production implementation.

OTHER
-----
package.json
    Previously inspected:
    Scripts: dev, build, start, lint.
    No dedicated test script/framework was listed.
    Node built-in test runner is available.

===============================================================================
SECTION 3 - KNOWN PRODUCTION BEHAVIOUR
===============================================================================

A. LIBRARY VALIDATION

The inspected libraryValidation.js excerpt exports:

- VALID_STATUSES
- VALID_RIGHTS
- ACCESS_MODES
- MIN_BOOK_PAGES
- MIN_BOOK_TEXT_LENGTH
- MIN_CHAPTER_TEXT_LENGTH
- MAX_CHAPTERS
- isHttpsUrl
- hasReaderContent
- hasVerifiedPageCount
- hasVerifiedExternalCover
- hasVerifiedRights
- hasVerifiedCoverRights
- hasVerifiedExternalRead
- canReadInternalBook
- canReadExternalBook
- canReadLibraryBook
- canDownloadLibraryBook
- canPublishLibraryBook
- getLibraryBookAccessMode
- validateLibraryBook

Known external reading requirements:
- HTTPS URL.
- Verified evidence.
- Publicly accessible content.
- Complete book available.
- Valid checkedAt.
- Verified page count.
- External cover verification.
- Reject permission-required, login-required, paywall,
  preview-only, metadata-only, restricted and incomplete flags.

Known internal reading requirements:
- Internal reader content.
- Complete chapters.
- Valid chapter schema.
- Publication and rights requirements.

Known download requirements:
- Internal readable book.
- Download enabled and allowed.
- Permitted format such as PDF, EPUB or TXT.
- Download URL and availability checks.

External books must not be allowed to download merely because
they are externally readable.

B. AUTOPUBLISHER

Known functions/behaviour from supplied code excerpt:

- DISCOVERERS map.
- interleaveBySource()
- discoverCandidates()
- findExistingRecord()
- preserveExistingValidRecord()
- prepareExternalRecord()
- makePreviewItem()
- runAutoPublisher()

Known source adapters:
- wikisource
- wikibooks
- gutenberg
- internet_archive
- open_library
- google_books

Known safeguards:
- Discovery candidates are checked for page evidence.
- Page threshold is at least 50 pages where required.
- Cover evidence is checked.
- Source completeness and unrestricted access are checked.
- Metadata-only candidates are not treated as publishable books.
- External text pages are verified before preparing a record.
- Public access must not require login, permission, payment,
  borrowing or checkout.
- Existing valid records should be preserved.
- AutoPublisher can update the real store.
  Do not run it in ordinary tests.

C. PUBLIC CATALOGUE API

index.js:
- GET route.
- Supports homepage view.
- Uses preparePublicHomepageBooks for homepage.
- Uses preparePublicCatalogue for catalogue.

discover.js:
- GET route.
- Loads Library Store.
- Prepares public catalogue and homepage results.
- Returns totals including readableTotal, homepageTotal and candidateTotal.

search.js:
- GET route.
- Query normalized with Unicode NFKC and lowercase.
- Searches title, titleEn, author, description, descriptionEn,
  publisher and authors.
- Supports category, language and accessMode filters.
- Allowed access modes reported:
  all, internal_reader, external_link.
- Page minimum: 1.
- Limit clamped between 1 and 50.
- Default limit: 24.
- Uses public catalogue preparation.

D. COLLECT API

collect.js:
- POST only.
- Requires LIBRARY_COLLECT_SECRET.
- Secret header: x-library-collect-secret.
- Body must be an object.
- Maximum body size: 128 KB.
- Incoming books: 1 to 50.
- Uses prepareLibraryImport.
- Uses upsertLibraryBooks.
- Reported published count: 0.
- This route can modify the actual store.
  Never call its real POST endpoint in this test runner.

E. AUTO-PUBLISH API

auto-publish.js:
- POST only.
- Requires LIBRARY_AUTOPUBLISH_SECRET.
- Requires a query.
- Calls runAutoPublisher.
- Can access remote sources and update the store.
  Never call its real POST endpoint in this test runner.

F. DELETE API

delete.js:
- POST only.
- Requires LIBRARY_DELETE_SECRET.
- Uses crypto timingSafeEqual.
- Requires record ID and exact title confirmation.
- Calls deleteLibraryBook.
- Can delete real records.
  Never call its real POST endpoint in this test runner.

G. INTERNAL READ API

read/[id].js:
- GET only.
- Checks ID format.
- Loads the requested record.
- Requires canReadInternalBook.
- Requires complete chapter schema (chapters-v1).
- Requires completeness = complete.
- Sanitizes HTML using sanitize-html.
- Allows HTTPS links only.
- Checks expected/imported chapter count consistency.

===============================================================================
SECTION 4 - TEST PLAN AND TRACKING
===============================================================================

STATUS LEGEND
-------------
[PASS]  Test actually passed.
[TODO]  Not yet implemented or not yet verified.
[SAFE]  Static check only; not a full runtime test.
[BLOCK] Requires source review or safe test harness first.
[SKIP]  Intentionally not executed due to destructive risk.

PHASE A - BASIC PROJECT AND STORE CHECKS
----------------------------------------
[ ] Project root exists.
[ ] Required source files exist.
[ ] package.json parses.
[ ] Library Store JSON parses.
[ ] Books collection exists.
[ ] Current record count is reported dynamically.
[ ] Duplicate non-empty IDs are detected.
[ ] Restricted-access flags are audited.

PHASE B - PRODUCTION VALIDATION UNIT TESTS
------------------------------------------
[ ] isHttpsUrl
[ ] hasReaderContent
[ ] hasVerifiedPageCount
[ ] hasVerifiedExternalCover
[ ] hasVerifiedRights
[ ] hasVerifiedCoverRights
[ ] hasVerifiedExternalRead
[ ] canReadInternalBook
[ ] canReadExternalBook
[ ] canReadLibraryBook
[ ] canDownloadLibraryBook
[ ] canPublishLibraryBook
[ ] getLibraryBookAccessMode
[ ] validateLibraryBook

These must test the real production exports, not copied functions.

PHASE C - PUBLIC API TESTS
-------------------------
[ ] Catalogue GET behaviour.
[ ] Homepage view.
[ ] Public catalogue filtering.
[ ] Discover GET behaviour.
[ ] Search query normalization.
[ ] Search category filter.
[ ] Search language filter.
[ ] Search accessMode filter.
[ ] Search pagination.
[ ] Search result limit boundaries.
[ ] Public API does not expose ineligible books.

PHASE D - INTERNAL READER TESTS
-------------------------------
[ ] Invalid ID rejection.
[ ] Missing book response.
[ ] Non-internal book rejection.
[ ] Ineligible book rejection.
[ ] Incomplete chapter rejection.
[ ] Chapter count mismatch rejection.
[ ] HTML sanitization.
[ ] HTTPS-only external links.
[ ] Valid complete reader response.

PHASE E - EXTERNAL BOOK TESTS
----------------------------
[ ] HTTPS requirement.
[ ] Verified evidence requirement.
[ ] Public access requirement.
[ ] Complete book requirement.
[ ] Page count verification.
[ ] Cover verification.
[ ] Permission-required rejection.
[ ] Login-required rejection.
[ ] Paywall rejection.
[ ] Preview-only rejection.
[ ] Metadata-only rejection.
[ ] Restricted/incomplete rejection.
[ ] External download restriction.

PHASE F - PROTECTED ROUTE SECURITY
----------------------------------
[ ] Collect rejects unsupported methods.
[ ] Collect rejects missing/invalid secret.
[ ] Collect validates payload size.
[ ] Collect validates incoming record count.
[ ] Auto-publish rejects unsupported methods.
[ ] Auto-publish rejects missing/invalid secret.
[ ] Delete rejects unsupported methods.
[ ] Delete rejects missing/invalid secret.
[ ] Delete requires exact title confirmation.

All tests must use isolated mocks or safe handler invocation.
Do not call mutating production POST endpoints against real data.

PHASE G - DUPLICATE DETECTION
-----------------------------
[ ] Existing five duplicate tests pass.
[ ] Inspect actual production duplicate logic.
[ ] Replace or supplement copied test logic with production tests.
[ ] Verify same source identity behaviour.
[ ] Verify different source behaviour.
[ ] Verify language separation.
[ ] Verify edition separation.
[ ] Verify missing identity handling.
[ ] Verify existing valid record preservation.

PHASE H - AUTOPUBLISHER
-----------------------
[ ] Source discovery mapping.
[ ] Candidate interleaving.
[ ] Candidate page evidence.
[ ] Cover evidence.
[ ] Metadata-only rejection.
[ ] Unrestricted access rejection.
[ ] Missing title rejection.
[ ] Missing read URL rejection.
[ ] Public page verification.
[ ] Existing record matching.
[ ] Existing valid record preservation.
[ ] Import validation.
[ ] Publication validation.

Use mocked discovery and storage.
Never run live publishing during unit tests.

PHASE I - END-TO-END AND REGRESSION
-----------------------------------
[ ] Start development server only when needed.
[ ] Test safe GET endpoints.
[ ] Verify API response shapes.
[ ] Verify no restricted book leaks into public results.
[ ] Verify no mutation occurred during tests.
[ ] Run npm build.
[ ] Run npm lint.
[ ] Run complete test suite.

===============================================================================
SECTION 5 - NEXT REQUIRED SOURCE REVIEW
===============================================================================

The following complete files must be inspected before building deeper
production unit/integration tests:

1. utils/library/libraryStore.js
2. utils/library/libraryHelpers.js
3. utils/library/libraryImport.js
4. utils/library/libraryValidation.js (full file)
5. utils/library/autoPublisher.js (full file)

Also inspect any additional modules imported by those files.

Reason:
The currently supplied source excerpts do not establish every import,
export, dependency or side effect. Do not invent module names or APIs.

Do not ask the user to repeat code already supplied.
Use the source already available in the conversation first.

===============================================================================
SECTION 6 - CURRENT PROGRESS RECORD
===============================================================================

Previously inspected:
- package.json
- Library API route inventory
- Library data file inventory
- libraryStore.json structure
- books.js
- categories.js
- libraryConfig.js
- Existing duplicate-detection test
- Several API route implementations
- libraryValidation.js excerpt
- autoPublisher.js excerpt

Previously reported store size:
- 192 records at the time of inspection.
- Always obtain the current number dynamically.

Previously reported initial test run:
- User ran the first version of this test runner.
- User reported: "All available checks passed."
- This is a user-reported result, not an independently reproduced result.

IMPORTANT TEST ACCURACY:
The first runner performed static source-pattern checks and ran
the existing duplicate-detection test.
It did NOT yet run full production-function unit tests or
complete live HTTP integration tests.

Do not claim all phases are complete.
Do not mark pending tests as passed without actually running them.

===============================================================================
SECTION 7 - FUTURE CHATGPT HANDOFF INSTRUCTIONS
===============================================================================

When the user says:
"AP Library API वाली टेस्ट फ़ाइल चलाओ"

Interpret it as:
- Project: AsthaPravah
- File: scripts/Test-LibraryApi.ps1
- Root: E:\Project\asthapravah

When the user says:
"AP Library API का काम आगे बढ़ाओ"

Use this file as the module handoff:
1. Read the project identity and policy.
2. Read the source inventory.
3. Read the known implementation behaviour.
4. Check the progress tracker.
5. Continue from the earliest meaningful pending task.
6. Do not confuse AsthaPravah with Shri Hanuman Garhi.
7. Do not ask the user to resend already supplied code.
8. Do not repeat tests already confirmed unless a regression requires it.
9. Do not modify production files without inspecting their full content.
10. Give complete coordinated code when changes are needed.
11. Give exact PowerShell commands and verification steps.
12. Do not use Git commands unless explicitly requested.
13. Never run destructive Library POST endpoints against real data.

When tests are added:
- Update this file's test plan.
- Mark only actually verified tests as completed.
- Preserve historical results.
- Keep the single-command execution workflow.
- Do not turn a static pattern check into a claim of runtime correctness.

===============================================================================
SECTION 8 - TEST RUNNER IMPLEMENTATION
===============================================================================
#>

$ErrorActionPreference = "Stop"

$ProjectRoot = "E:\Project\asthapravah"

if (-not (Test-Path -LiteralPath $ProjectRoot -PathType Container)) {
    throw "AsthaPravah project folder not found: $ProjectRoot"
}

Set-Location $ProjectRoot

$script:Passed = 0
$script:Failed = 0
$script:Skipped = 0
$script:Results = [System.Collections.Generic.List[string]]::new()

function Add-TestResult {
    param(
        [string]$Name,
        [ValidateSet("PASS", "FAIL", "SAFE", "SKIP")]
        [string]$Status,
        [string]$Details = ""
    )

    $line = "$Status | $Name"
    if ($Details) {
        $line += " | $Details"
    }

    $script:Results.Add($line)

    switch ($Status) {
        "PASS" {
            $script:Passed++
            Write-Host "[PASS] $Name" -ForegroundColor Green
        }
        "SAFE" {
            $script:Passed++
            Write-Host "[SAFE] $Name" -ForegroundColor Cyan
        }
        "FAIL" {
            $script:Failed++
            Write-Host "[FAIL] $Name" -ForegroundColor Red
            if ($Details) {
                Write-Host "       $Details" -ForegroundColor Yellow
            }
        }
        "SKIP" {
            $script:Skipped++
            Write-Host "[SKIP] $Name" -ForegroundColor Yellow
            if ($Details) {
                Write-Host "       $Details" -ForegroundColor DarkYellow
            }
        }
    }
}

function Test-RequiredFile {
    param([string]$RelativePath)

    $exists = Test-Path -LiteralPath $RelativePath -PathType Leaf

    if ($exists) {
        Add-TestResult "Required file: $RelativePath" "PASS"
    }
    else {
        Add-TestResult "Required file: $RelativePath" "FAIL" "File not found"
    }

    return $exists
}

function Test-SourcePattern {
    param(
        [string]$RelativePath,
        [string]$Pattern,
        [string]$TestName
    )

    if (-not (Test-Path -LiteralPath $RelativePath -PathType Leaf)) {
        Add-TestResult $TestName "FAIL" "Source file missing: $RelativePath"
        return
    }

    $source = Get-Content -LiteralPath $RelativePath -Raw

    if ([regex]::IsMatch(
        $source,
        $Pattern,
        [System.Text.RegularExpressions.RegexOptions]::IgnoreCase
    )) {
        Add-TestResult $TestName "SAFE" "Static source check only"
    }
    else {
        Add-TestResult $TestName "FAIL" "Expected pattern not found in $RelativePath"
    }
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " ASTHAPRAVAH - LIBRARY API MASTER TEST RUNNER" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "Project : $ProjectRoot"
Write-Host "Date    : $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
Write-Host ""

# ----------------------------------------------------------------
# A. Required files
# ----------------------------------------------------------------

Write-Host "`nA. REQUIRED FILES" -ForegroundColor Cyan

$requiredFiles = @(
    "package.json",
    "data\library\libraryStore.json",
    "data\library\books.js",
    "data\library\categories.js",
    "data\library\libraryConfig.js",
    "utils\library\libraryStore.js",
    "utils\library\libraryHelpers.js",
    "utils\library\libraryImport.js",
    "utils\library\libraryValidation.js",
    "utils\library\autoPublisher.js",
    "pages\api\library\index.js",
    "pages\api\library\discover.js",
    "pages\api\library\search.js",
    "pages\api\library\collect.js",
    "pages\api\library\auto-publish.js",
    "pages\api\library\delete.js",
    "pages\api\library\read\[id].js",
    "temp-tests\duplicate-detection.test.mjs"
)

foreach ($file in $requiredFiles) {
    Test-RequiredFile $file | Out-Null
}

# ----------------------------------------------------------------
# B. Package and runtime
# ----------------------------------------------------------------

Write-Host "`nB. PACKAGE AND RUNTIME" -ForegroundColor Cyan

try {
    $package = Get-Content ".\package.json" -Raw | ConvertFrom-Json
    Add-TestResult "package.json valid JSON" "PASS"

    Write-Host "       Package: $($package.name)"
    Write-Host "       Node: $(node --version 2>$null)"
    Write-Host "       npm : $(npm --version 2>$null)"

    if ($package.scripts.test) {
        Write-Host "       Existing test script: $($package.scripts.test)"
    }
    else {
        Add-TestResult "package.json test script" "SKIP" "No test script was listed in the previously inspected package.json"
    }
}
catch {
    Add-TestResult "package.json valid JSON" "FAIL" $_.Exception.Message
}

# ----------------------------------------------------------------
# C. Library Store
# ----------------------------------------------------------------

Write-Host "`nC. LIBRARY STORE" -ForegroundColor Cyan

$storePath = ".\data\library\libraryStore.json"

if (Test-Path -LiteralPath $storePath -PathType Leaf) {
    try {
        $store = Get-Content -LiteralPath $storePath -Raw | ConvertFrom-Json

        Add-TestResult "Library Store JSON parses" "PASS"

        if ($null -ne $store.books) {
            $books = @($store.books)
            Add-TestResult "Library Store books collection exists" "PASS"
            Write-Host "       Current record count: $($books.Count)"

            $ids = @(
                $books |
                Where-Object { $_.id } |
                ForEach-Object { [string]$_.id }
            )

            $duplicates = @(
                $ids | Group-Object | Where-Object Count -gt 1
            )

            if ($duplicates.Count -eq 0) {
                Add-TestResult "No duplicate non-empty book IDs" "PASS"
            }
            else {
                $duplicateNames = ($duplicates | ForEach-Object Name) -join ", "
                Add-TestResult "No duplicate non-empty book IDs" "FAIL" $duplicateNames
            }

            $restrictedFlags = [System.Collections.Generic.List[string]]::new()

            foreach ($book in $books) {
                foreach ($flag in @(
                    "permissionRequired",
                    "requiresPermission",
                    "loginRequired",
                    "paywall",
                    "restricted",
                    "previewOnly",
                    "metadataOnly"
                )) {
                    $property = $book.PSObject.Properties[$flag]

                    if ($null -ne $property -and $property.Value -eq $true) {
                        $restrictedFlags.Add("$($book.id):$flag")
                    }
                }
            }

            if ($restrictedFlags.Count -eq 0) {
                Add-TestResult "No explicit restricted flags on top-level book records" "PASS"
            }
            else {
                Add-TestResult "No explicit restricted flags on top-level book records" "FAIL" ($restrictedFlags -join "; ")
            }
        }
        else {
            Add-TestResult "Library Store books collection exists" "FAIL"
        }
    }
    catch {
        Add-TestResult "Library Store integrity" "FAIL" $_.Exception.Message
    }
}
else {
    Add-TestResult "Library Store integrity" "FAIL" "Store file missing"
}

# ----------------------------------------------------------------
# D. Validation source checks
# ----------------------------------------------------------------

Write-Host "`nD. VALIDATION SOURCE CHECKS" -ForegroundColor Cyan

$validation = "utils\library\libraryValidation.js"

$validationPatterns = @(
    @{ Pattern = "isHttpsUrl"; Name = "HTTPS URL validator exists" },
    @{ Pattern = "hasReaderContent"; Name = "Reader content validator exists" },
    @{ Pattern = "hasVerifiedPageCount"; Name = "Verified page count validator exists" },
    @{ Pattern = "hasVerifiedExternalCover"; Name = "External cover validator exists" },
    @{ Pattern = "hasVerifiedRights"; Name = "Rights validator exists" },
    @{ Pattern = "hasVerifiedCoverRights"; Name = "Cover rights validator exists" },
    @{ Pattern = "hasVerifiedExternalRead"; Name = "External reading evidence validator exists" },
    @{ Pattern = "canReadInternalBook"; Name = "Internal reading eligibility exists" },
    @{ Pattern = "canReadExternalBook"; Name = "External reading eligibility exists" },
    @{ Pattern = "canReadLibraryBook"; Name = "General reading eligibility exists" },
    @{ Pattern = "canDownloadLibraryBook"; Name = "Download eligibility exists" },
    @{ Pattern = "canPublishLibraryBook"; Name = "Publication eligibility exists" },
    @{ Pattern = "getLibraryBookAccessMode"; Name = "Access mode resolver exists" },
    @{ Pattern = "validateLibraryBook"; Name = "Book validator exists" },
    @{ Pattern = "permissionRequired|requiresPermission"; Name = "Permission restriction considered" },
    @{ Pattern = "loginRequired"; Name = "Login restriction considered" },
    @{ Pattern = "paywall|previewOnly|metadataOnly|restricted|incomplete"; Name = "Incomplete/restricted external content considered" },
    @{ Pattern = "chapters-v1|chapter"; Name = "Reader chapter validation considered" }
)

foreach ($item in $validationPatterns) {
    Test-SourcePattern $validation $item.Pattern $item.Name
}

# ----------------------------------------------------------------
# E. AutoPublisher source checks
# ----------------------------------------------------------------

Write-Host "`nE. AUTOPUBLISHER SOURCE CHECKS" -ForegroundColor Cyan

$publisher = "utils\library\autoPublisher.js"

$publisherPatterns = @(
    @{ Pattern = "DISCOVERERS"; Name = "Source discovery registry exists" },
    @{ Pattern = "interleaveBySource"; Name = "Source interleaving exists" },
    @{ Pattern = "discoverCandidates"; Name = "Candidate discovery exists" },
    @{ Pattern = "findExistingRecord"; Name = "Existing record matching exists" },
    @{ Pattern = "preserveExistingValidRecord"; Name = "Existing valid record preservation exists" },
    @{ Pattern = "prepareExternalRecord"; Name = "External record preparation exists" },
    @{ Pattern = "verifyPublicTextPage"; Name = "Public text verification exists" },
    @{ Pattern = "metadataOnly"; Name = "Metadata-only rejection logic is referenced" },
    @{ Pattern = "requiresPermission|permissionRequired|hasUnrestrictedAccess"; Name = "Unrestricted access policy is referenced" },
    @{ Pattern = "runAutoPublisher"; Name = "AutoPublisher entry point exists" }
)

foreach ($item in $publisherPatterns) {
    Test-SourcePattern $publisher $item.Pattern $item.Name
}

# ----------------------------------------------------------------
# F. API source checks
# ----------------------------------------------------------------

Write-Host "`nF. API SOURCE CHECKS" -ForegroundColor Cyan

$apiChecks = @(
    @{ File = "pages\api\library\index.js"; Pattern = "preparePublicCatalogue"; Name = "Catalogue uses public catalogue preparation" },
    @{ File = "pages\api\library\index.js"; Pattern = "preparePublicHomepageBooks"; Name = "Homepage uses public homepage preparation" },
    @{ File = "pages\api\library\discover.js"; Pattern = "preparePublicCatalogue"; Name = "Discover uses public catalogue preparation" },
    @{ File = "pages\api\library\search.js"; Pattern = "preparePublicCatalogue"; Name = "Search uses public catalogue preparation" },
    @{ File = "pages\api\library\search.js"; Pattern = "category"; Name = "Search category filter referenced" },
    @{ File = "pages\api\library\search.js"; Pattern = "language"; Name = "Search language filter referenced" },
    @{ File = "pages\api\library\search.js"; Pattern = "accessMode"; Name = "Search access mode filter referenced" },
    @{ File = "pages\api\library\search.js"; Pattern = "limit|page"; Name = "Search pagination referenced" },
    @{ File = "pages\api\library\collect.js"; Pattern = "LIBRARY_COLLECT_SECRET"; Name = "Collect secret protection exists" },
    @{ File = "pages\api\library\collect.js"; Pattern = "POST"; Name = "Collect POST method handling exists" },
    @{ File = "pages\api\library\auto-publish.js"; Pattern = "LIBRARY_AUTOPUBLISH_SECRET"; Name = "Auto-publish secret protection exists" },
    @{ File = "pages\api\library\auto-publish.js"; Pattern = "POST"; Name = "Auto-publish POST method handling exists" },
    @{ File = "pages\api\library\delete.js"; Pattern = "LIBRARY_DELETE_SECRET"; Name = "Delete secret protection exists" },
    @{ File = "pages\api\library\delete.js"; Pattern = "timingSafeEqual"; Name = "Delete timing-safe secret comparison exists" },
    @{ File = "pages\api\library\delete.js"; Pattern = "POST"; Name = "Delete POST method handling exists" },
    @{ File = "pages\api\library\delete.js"; Pattern = "confirm|title"; Name = "Delete confirmation safeguard referenced" }
)

foreach ($item in $apiChecks) {
    Test-SourcePattern $item.File $item.Pattern $item.Name
}

# ----------------------------------------------------------------
# G. Reader API source checks
# ----------------------------------------------------------------

Write-Host "`nG. INTERNAL READER SOURCE CHECKS" -ForegroundColor Cyan

$reader = "pages\api\library\read\[id].js"

$readerChecks = @(
    @{ Pattern = "canReadInternalBook"; Name = "Reader checks internal reading eligibility" },
    @{ Pattern = "chapters-v1|completeness"; Name = "Reader checks chapter completeness" },
    @{ Pattern = "sanitize-html"; Name = "Reader HTML sanitization referenced" },
    @{ Pattern = "https"; Name = "Reader HTTPS link restriction referenced" }
)

foreach ($item in $readerChecks) {
    Test-SourcePattern $reader $item.Pattern $item.Name
}

# ----------------------------------------------------------------
# H. Existing duplicate detection test
# ----------------------------------------------------------------

Write-Host "`nH. EXISTING DUPLICATE DETECTION TEST" -ForegroundColor Cyan

$duplicateTest = ".\temp-tests\duplicate-detection.test.mjs"

if (Test-Path -LiteralPath $duplicateTest -PathType Leaf) {
    & node --test $duplicateTest
    $exitCode = $LASTEXITCODE

    if ($exitCode -eq 0) {
        Add-TestResult "Existing duplicate-detection test suite" "PASS"
    }
    else {
        Add-TestResult "Existing duplicate-detection test suite" "FAIL" "Node exit code: $exitCode"
    }
}
else {
    Add-TestResult "Existing duplicate-detection test suite" "SKIP" "Test file missing"
}

# ----------------------------------------------------------------
# I. Explicitly pending production tests
# ----------------------------------------------------------------

Write-Host "`nI. PENDING TEST PHASES" -ForegroundColor Cyan

$pending = @(
    "Real production validation unit tests",
    "Public Catalogue and Homepage HTTP integration tests",
    "Discover API HTTP integration tests",
    "Search filters and pagination runtime tests",
    "Internal Reader runtime and sanitization tests",
    "External book evidence positive/negative tests",
    "Collect unauthorized/method tests using isolated mocks",
    "Auto-publish unauthorized/method tests using isolated mocks",
    "Delete unauthorized/method tests using isolated mocks",
    "Production duplicate logic tests",
    "AutoPublisher mocked discovery and preservation tests",
    "Full end-to-end regression tests"
)

foreach ($item in $pending) {
    Add-TestResult $item "SKIP" "Not yet implemented as a verified production test"
}

# ----------------------------------------------------------------
# J. Destructive operation safety
# ----------------------------------------------------------------

Write-Host "`nJ. SAFETY" -ForegroundColor Cyan

Add-TestResult "No Collect POST request sent" "PASS"
Add-TestResult "No Auto-publish POST request sent" "PASS"
Add-TestResult "No Delete POST request sent" "PASS"
Add-TestResult "No deliberate Library Store modification" "PASS"

Write-Host "No mutating endpoint was invoked by this runner." -ForegroundColor Green

# ----------------------------------------------------------------
# K. Summary and report
# ----------------------------------------------------------------

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " TEST SUMMARY" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

Write-Host "Passed / Safe : $script:Passed" -ForegroundColor Green
Write-Host "Failed        : $script:Failed" -ForegroundColor Red
Write-Host "Skipped       : $script:Skipped" -ForegroundColor Yellow

$reportDirectory = ".\scripts\test-reports"
New-Item -ItemType Directory -Force -Path $reportDirectory | Out-Null

$reportFile = Join-Path $reportDirectory (
    "LibraryApi-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".txt"
)

$report = @(
    "ASTHAPRAVAH - LIBRARY API MASTER TEST REPORT"
    "Date: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
    "Project: $ProjectRoot"
    ""
    "Passed/Safe: $script:Passed"
    "Failed: $script:Failed"
    "Skipped/Pending: $script:Skipped"
    ""
    "RESULTS:"
) + $script:Results + @(
    ""
    "IMPORTANT:"
    "SAFE means static source inspection only."
    "SKIP means not implemented or deliberately not executed."
    "The report does not claim full production verification."
    "No mutating Library POST endpoint was called."
)

$report | Set-Content -LiteralPath $reportFile -Encoding UTF8

Write-Host ""
Write-Host "Report saved:"
Write-Host $reportFile -ForegroundColor Cyan

if ($script:Failed -gt 0) {
    Write-Host ""
    Write-Host "FAILURES FOUND. Review the report before modifying production code." -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Available checks completed. Pending phases remain listed above." -ForegroundColor Green
exit 0
