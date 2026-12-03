# Company Outlook: sector templates

Owner, 2026-12-02: "lets continue with sector template, lets create categories of thesis for each and after that we
will populate the universe". **Status: templates written for review; nothing populated or run.** Lab
`src/outlook/sectors/make_templates.py` writes `templates.json` (the machine form of this page).

## How a company's thesis list is made

1. **The common layer, for every company:** the general theses of the CVX and JPM files: costs against revenue,
   share count, acquisitions, valuation, the beat habit, the release's tone, report timing, insiders, funds, short
   sales, options, trading, crowd, news, the stretch and run-up before the report, the last reaction.
2. **The sector template, by the company's sub-industry** (GICS, as the desk registry holds it): the world theses
   (the outside drivers: macro series, customers, suppliers, peers) and the business theses that fit the business.
3. **Peers are chosen from data** at populating: the largest S&P 500 companies of the same sub-industry. Customer
   lists that cross sub-industries are named in the template (the hyperscalers for chips, servers and data-center
   REITs; the oil producers for oil services; the airlines for aircraft; the drug makers for lab tools; the
   telecoms for network equipment).
4. **A company we know well keeps its own file** (AMD, CVX, JPM); the template is for the rest.

Data marks: plain = held now; *(to add)* = a FRED series to add to the FRED collector; *(no source yet)* = listed and
waiting. Monthly and quarterly series are read by their publication date (our FRED files keep every vintage with
the day it was published), never by the month they describe. Direction: whether a higher reading is expected to
lift (up) or weigh on (down) the figure or the stock.

## Energy (21 companies)

### Oil and gas producers (integrated, exploration and production) (11 companies; `energy_producers`)

Sub-industries: Integrated Oil & Gas, Oil & Gas Exploration & Production.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Oil prices set the quarter's revenue | FRED DCOILBRENTEU, quarter average on a year earlier | up | revYoy, surprise |
| Oil's move from the quarter before carries into the quarter | FRED DCOILWTICO, quarter average on the quarter before | up | revQoq, surprise |
| Natural gas prices set the gas revenue | FRED DHHNGSP, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Oil's move between reports moves the stock | FRED DCOILBRENTEU, its move between reports against the stock's | up | before |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: capital spending growth (capex).

### Refining and marketing (3 companies; `energy_refining`)

Sub-industries: Oil & Gas Refining & Marketing.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Gasoline prices set the refined product revenue | FRED DGASNYH, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Distillate prices set the refined product revenue | FRED DHOILNYH, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Crude is the refiner's cost | FRED DCOILWTICO, quarter average on a year earlier | down | surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

### Pipelines, storage and transportation (4 companies; `energy_midstream`)

Sub-industries: Oil & Gas Storage & Transportation.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Gas prices drive the volumes shipped | FRED DHHNGSP, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Long yields weigh on income stocks between reports | FRED DGS10, its move between reports against the stock's | down | before |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: interest cost growing faster than revenue (intexp against revenue).

### Oil and gas equipment and services (3 companies; `energy_services`)

Sub-industries: Oil & Gas Equipment & Services.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| The producers' capital spending is the service companies' revenue | capex of named companies, on a year earlier | up | revYoy, surprise |
| Oil prices lead drilling budgets | FRED DCOILWTICO, quarter average on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: receivables growing faster than sales precede a weaker quarter (acctRec against revenue).

## Materials (24 companies)

### Chemicals and industrial gases (9 companies; `materials_chemicals`)

Sub-industries: Commodity Chemicals, Industrial Gases, Specialty Chemicals.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Industrial production sets the demand for chemicals | FRED INDPRO, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Natural gas is the feedstock and energy cost | FRED DHHNGSP, quarter average on a year earlier *(to add)* | down | surprise |
| A strong dollar shrinks foreign sales in dollars | FRED DTWEXBGS, quarter average on a year earlier | down | revYoy |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

### Metals and mining (steel, copper, gold, aluminum) (4 companies; `materials_metals`)

Sub-industries: Copper, Gold, Steel.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| The metal's price sets the revenue (copper) | FRED PCOPPUSDM, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Steel prices set the revenue (steel) | FRED WPU101, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| The gold price sets the revenue (gold) | a gold price series *(no source yet)* | — | — |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: capital spending growth (capex).

### Packaging, paper and containers (6 companies; `materials_packaging`)

Sub-industries: Metal, Glass & Plastic Containers, Paper & Plastic Packaging Products & Materials.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Retail sales drive packaging volumes | FRED RSAFS, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Paperboard prices set the revenue | FRED WPU0913, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

### Construction materials (3 companies; `materials_construction`)

Sub-industries: Construction Materials.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Construction spending drives aggregates and cement | FRED TTLCONS, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Housing starts drive residential demand | FRED HOUST, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

### Fertilizers and agricultural chemicals (2 companies; `materials_agriculture`)

Sub-industries: Fertilizers & Agricultural Chemicals.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Crop prices set farmers' spending on fertilizer | FRED PMAIZMTUSDM, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Natural gas is the cost of nitrogen fertilizer | FRED DHHNGSP, quarter average on a year earlier *(to add)* | down | surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

## Industrials (83 companies)

### Aerospace and defense (13 companies; `ind_aerospace`)

Sub-industries: Aerospace & Defense.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Defense spending sets defense revenue | FRED FDEFX, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| The airlines' revenue leads commercial aircraft and parts | revenue of named companies, on a year earlier | up | revYoy |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue); receivables growing faster than sales precede a weaker quarter (acctRec against revenue).

### Machinery, electrical equipment and components (30 companies; `ind_machinery`)

Sub-industries: Agricultural & Farm Machinery, Construction Machinery & Heavy Transportation Equipment, Electrical Components & Equipment, Heavy Electrical Equipment, Industrial Conglomerates, Industrial Machinery & Supplies & Components.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Orders for capital goods lead machinery revenue | FRED NEWORDER, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Industrial production sets the demand for equipment | FRED INDPRO, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Capacity use leads investment | FRED TCU, quarter average on a year earlier (difference) *(to add)* | up | revYoy, surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue); receivables growing faster than sales precede a weaker quarter (acctRec against revenue).

### Building products and construction and engineering (11 companies; `ind_building`)

Sub-industries: Building Products, Construction & Engineering.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Housing starts drive building products | FRED HOUST, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Non-residential construction drives the contractors | FRED TLNRESCONS, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Mortgage rates move housing-linked stocks between reports | FRED MORTGAGE30US, its move between reports against the stock's | down | before |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

### Rail, trucking, freight and logistics (11 companies; `ind_transport`)

Sub-industries: Air Freight & Logistics, Cargo Ground Transportation, Passenger Ground Transportation, Rail Transportation.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Freight shipments set the volumes | FRED FRGSHPUSM649NCIS, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Industrial production fills the trains and trucks | FRED INDPRO, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Diesel is the carriers' fuel cost | FRED DHOILNYH, quarter average on a year earlier *(to add)* | down | surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

### Passenger airlines (3 companies; `ind_airlines`)

Sub-industries: Passenger Airlines.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Jet fuel is the largest cost after labor | FRED DJFUELUSGULF, quarter average on a year earlier *(to add)* | down | surprise |
| Passenger traffic sets the revenue | FRED AIRRPMTSID11, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Consumer confidence leads leisure travel | FRED UMCSENT, quarter average on a year earlier (difference) *(to add)* | up | revYoy, surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

### Business services, staffing, consulting and distributors (15 companies; `ind_services`)

Sub-industries: Data Processing & Outsourced Services, Diversified Support Services, Environmental & Facilities Services, Human Resource & Employment Services, Research & Consulting Services, Trading Companies & Distributors.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Hiring sets the demand for staffing and services | FRED PAYEMS, quarter average on a year earlier | up | revYoy, surprise |
| Temporary help employment is staffing revenue | FRED TEMPHELPS, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Industrial production drives the distributors | FRED INDPRO, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: receivables growing faster than sales precede a weaker quarter (acctRec against revenue).

## Consumer Discretionary (47 companies)

### Automobiles, parts and auto retail (7 companies; `cd_autos`)

Sub-industries: Automobile Manufacturers, Automotive Parts & Equipment, Automotive Retail.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Vehicle sales set the revenue | FRED TOTALSA, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Short rates set car loan costs | FRED DGS2, its move between reports against the stock's | down | before |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

### Homebuilders, home improvement and home furnishings (7 companies; `cd_housing`)

Sub-industries: Home Improvement Retail, Homebuilding, Homefurnishing Retail.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Housing starts set the builders' volume | FRED HOUST, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| New home sales lead the builders' revenue | FRED HSN1F, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Mortgage rates move the stocks between reports | FRED MORTGAGE30US, its move between reports against the stock's | down | before |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

### Retail, apparel and footwear (15 companies; `cd_retail`)

Sub-industries: Apparel Retail, Apparel, Accessories & Luxury Goods, Broadline Retail, Computer & Electronics Retail, Consumer Electronics, Distributors, Footwear, Leisure Products, Other Specialty Retail.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Retail sales set the revenue | FRED RSAFS, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Consumer confidence leads discretionary spending | FRED UMCSENT, quarter average on a year earlier (difference) *(to add)* | up | revYoy, surprise |
| Online's share of retail moves sales between channels | FRED ECOMPCTSA, quarter average on a year earlier (difference) *(to add)* | up | revYoy, surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

### Restaurants, hotels, cruise lines, casinos and leisure (18 companies; `cd_leisure`)

Sub-industries: Casinos & Gaming, Hotels, Resorts & Cruise Lines, Restaurants, Specialized Consumer Services.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Spending at restaurants and bars | FRED RSFSDP, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Consumer confidence leads travel and leisure | FRED UMCSENT, quarter average on a year earlier (difference) *(to add)* | up | revYoy, surprise |
| Gasoline prices take money from leisure | FRED DGASNYH, quarter average on a year earlier *(to add)* | down | surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

## Consumer Staples (34 companies)

### Food, beverages, household and personal products, tobacco (26 companies; `cs_products`)

Sub-industries: Agricultural Products & Services, Distillers & Vintners, Household Products, Packaged Foods & Meats, Personal Care Products, Soft Drinks & Non-alcoholic Beverages, Tobacco.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Food prices are the pricing power | FRED CUSR0000SAF11, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Crop prices are the input cost | FRED PMAIZMTUSDM, quarter average on a year earlier *(to add)* | down | surprise |
| A strong dollar shrinks foreign sales in dollars | FRED DTWEXBGS, quarter average on a year earlier | down | revYoy |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

### Food and staples retail and distribution (8 companies; `cs_retail`)

Sub-industries: Consumer Staples Merchandise Retail, Food Distributors, Food Retail.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Grocery store sales set the revenue | FRED RSGCS, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Food inflation lifts the ticket | FRED CUSR0000SAF11, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

## Health Care (60 companies)

### Pharmaceuticals and biotechnology (15 companies; `hc_pharma`)

Sub-industries: Biotechnology, Pharmaceuticals.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| A strong dollar shrinks foreign sales in dollars | FRED DTWEXBGS, quarter average on a year earlier | down | revYoy |
| Drug pricing rules and approvals | FDA approval calendar *(no source yet)* | — | — |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: research spending growing faster than revenue (rnd against revenue).

### Medical devices, supplies and equipment (19 companies; `hc_devices`)

Sub-industries: Health Care Equipment, Health Care Supplies.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Medical care prices | FRED CPIMEDSL, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Procedure volumes | hospital procedure volumes *(no source yet)* | — | — |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue); research spending growing faster than revenue (rnd against revenue).

### Managed care, services, facilities and distributors (17 companies; `hc_services`)

Sub-industries: Health Care Distributors, Health Care Facilities, Health Care Services, Health Care Technology, Managed Health Care.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Medical cost trend | FRED CPIMEDSL, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Employment carries health coverage | FRED UNRATE, quarter average on a year earlier (difference) | down | revYoy, surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: receivables growing faster than sales precede a weaker quarter (acctRec against revenue).

### Life sciences tools and services (9 companies; `hc_tools`)

Sub-industries: Life Sciences Tools & Services.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| The drug makers' research spending is the tools' revenue | rnd of named companies, on a year earlier | up | revYoy |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

## Financials (76 companies)

### Banks (13 companies; `fin_banks`)

Sub-industries: Diversified Banks, Regional Banks.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Higher short rates lift net interest income | FRED DFF, quarter average on a year earlier (difference) | up | revYoy, surprise |
| A steeper yield curve widens the lending margin | FRED T10Y2Y, quarter average on the quarter before (difference) | up | revQoq, surprise |
| Credit stress raises provisions | FRED BAMLH0A0HYM2, quarter average on a year earlier (difference) | down | surprise |
| Loan growth of US banks | FRED TOTLL, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Rising long yields lift bank stocks between reports | FRED DGS10, its move between reports against the stock's | up | before |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: deposit growth funds the lending (deposits).

### Investment banks, brokers, exchanges and asset managers (29 companies; `fin_markets`)

Sub-industries: Asset Management & Custody Banks, Financial Exchanges & Data, Investment Banking & Brokerage, Multi-Sector Holdings.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Market volatility lifts trading revenue | FRED VIXCLS, quarter average on a year earlier | up | revYoy, surprise |
| The stock market's level sets fees on assets | FRED SP500, its move between reports against the stock's *(to add)* | up | before |
| Credit spreads move issuance and fees | FRED BAMLC0A0CM, quarter average on a year earlier (difference) | down | surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

### Insurance (property and casualty, life, brokers, reinsurance) (23 companies; `fin_insurance`)

Sub-industries: Insurance Brokers, Life & Health Insurance, Multi-line Insurance, Property & Casualty Insurance, Reinsurance.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Long yields lift investment income | FRED DGS10, its move between reports against the stock's | up | before |
| Car repair and replacement costs raise claims | FRED CUSR0000SETE, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Catastrophe losses | catastrophe loss estimates *(no source yet)* | — | — |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

### Payments, consumer finance and financial data (11 companies; `fin_payments`)

Sub-industries: Consumer Finance, Transaction & Payment Processing Services.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Spending volumes set payment revenue | FRED RSAFS, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Consumer credit growth | FRED TOTALSL, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Card delinquencies raise losses | FRED DRCCLACBS, quarter average on a year earlier (difference) *(to add)* | down | surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: receivables growing faster than sales precede a weaker quarter (acctRec against revenue).

## Information Technology (76 companies)

### Semiconductors and semiconductor equipment (20 companies; `it_semis`)

Sub-industries: Semiconductor Materials & Equipment, Semiconductors.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| The hyperscalers' capital spending buys data-center chips | capex of named companies, on a year earlier | up | revYoy, surprise |
| The foundry's monthly sales show the quarter early | TSMC's monthly sales (held) | up | revYoy, surprise |
| US chip output | FRED IPG3344S, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Export rules on advanced chips | Federal Register export rules (held) | down | before |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

### Software and IT services (29 companies; `it_software`)

Sub-industries: Application Software, IT Consulting & Other Services, Internet Services & Infrastructure, Systems Software.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| The hyperscalers' spending shows the cloud market | capex of named companies, on a year earlier | up | revYoy |
| Hiring sets seat-based demand | FRED PAYEMS, quarter average on a year earlier | up | revYoy, surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: deferred revenue growth leads revenue (deferredRev); receivables growing faster than sales precede a weaker quarter (acctRec against revenue).

### Hardware, communications equipment and electronics (27 companies; `it_hardware`)

Sub-industries: Communications Equipment, Electronic Components, Electronic Equipment & Instruments, Electronic Manufacturing Services, Technology Distributors, Technology Hardware, Storage & Peripherals.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| The hyperscalers' capital spending buys servers and networks | capex of named companies, on a year earlier | up | revYoy, surprise |
| PC shipments set the PC market | quarterly PC shipments (held) | up | revYoy |
| The telecoms' capital spending buys network equipment | capex of named companies, on a year earlier | up | revYoy |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: inventory growing faster than sales precedes discounting (inventory against revenue).

## Communication Services (19 companies)

### Interactive media, advertising, entertainment and games (13 companies; `cm_media`)

Sub-industries: Advertising, Broadcasting, Interactive Home Entertainment, Interactive Media & Services, Movies & Entertainment, Publishing.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Retail sales lead advertising budgets | FRED RSAFS, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Consumer confidence leads entertainment spending | FRED UMCSENT, quarter average on a year earlier (difference) *(to add)* | up | revYoy, surprise |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: deferred revenue growth leads revenue (deferredRev).

### Telecom and cable (6 companies; `cm_telecom`)

Sub-industries: Cable & Satellite, Integrated Telecommunication Services, Wireless Telecommunication Services.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Long yields weigh on income stocks between reports | FRED DGS10, its move between reports against the stock's | down | before |
| Subscriber additions | subscriber counts *(no source yet)* | — | — |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |
| The peers' report-day moves lean the reaction | report-day moves of the sub-industry's largest companies | up | reaction |

Business theses added: capital spending growth (capex); interest cost growing faster than revenue (intexp against revenue).

## Utilities (31 companies)

### Electric, gas, water and multi-utilities, power producers (31 companies; `utilities`)

Sub-industries: Electric Utilities, Gas Utilities, Independent Power Producers & Energy Traders, Multi-Utilities, Water Utilities.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Long yields weigh on utilities between reports | FRED DGS10, its move between reports against the stock's | down | before |
| Gas prices set fuel costs and power prices | FRED DHHNGSP, quarter average on a year earlier *(to add)* | down | surprise |
| Power output | FRED IPG2211S, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Weather (heating and cooling days) | degree days *(no source yet)* | — | — |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: capital spending growth (capex); interest cost growing faster than revenue (intexp against revenue).

## Real Estate (30 companies)

### REITs and real estate services (30 companies; `real_estate`)

Sub-industries: Data Center REITs, Health Care REITs, Hotel & Resort REITs, Industrial REITs, Multi-Family Residential REITs, Office REITs, Other Specialized REITs, Real Estate Services, Retail REITs, Self-Storage REITs, Single-Family Residential REITs, Telecom Tower REITs, Timber REITs.

| World thesis | Measured by | Direction | Speaks to |
|---|---|---|---|
| Long yields weigh on REITs between reports | FRED DGS10, its move between reports against the stock's | down | before |
| Rents set the revenue (residential) | FRED CUSR0000SEHA, quarter average on a year earlier *(to add)* | up | revYoy, surprise |
| Credit spreads set the cost of refinancing | FRED BAMLC0A0CM, quarter average on a year earlier (difference) | down | surprise |
| The hyperscalers' spending fills data centers and towers (data center and tower REITs) | capex of named companies, on a year earlier | up | revYoy |
| The peers' revenue shows the industry's quarter | revenue of the sub-industry's largest companies, on a year earlier | up | revYoy, surprise |

Business theses added: interest cost growing faster than revenue (intexp against revenue).

## What populating needs (the next step, after review)

- **35 FRED series** for the existing FRED collector, as their own group so the macro reports that read the
  current list are not changed: AIRRPMTSID11, CPIMEDSL, CUSR0000SAF11, CUSR0000SEHA, CUSR0000SETE, DGASNYH, DHHNGSP, DHOILNYH, DJFUELUSGULF, DRCCLACBS, ECOMPCTSA, FDEFX, FRGSHPUSM649NCIS, HOUST, HSN1F, INDPRO, IPG2211S, IPG3344S, NEWORDER, PCOPPUSDM, PMAIZMTUSDM, RSAFS, RSFSDP, RSGCS, SP500, TCU, TEMPHELPS, TLNRESCONS, TOTALSA, TOTALSL, TOTLL, TTLCONS, UMCSENT, WPU0913, WPU101. Each identifier is checked against FRED when it is added.
- **Reading monthly and quarterly series by publication date** in the series thesis (it reads daily market series
  by date today), with tests.
- **General wording** for the business theses that today name one field (share count, operating expenses).
- **Peers from the sub-industry**, chosen when a company's file is made, and the composer that writes one thesis
  file per company from the common layer and its template.
- **No source yet** (listed, not read): FDA approval calendar, a gold price series, catastrophe loss estimates, degree days, hospital procedure volumes, subscriber counts.
- Then: build every company's outlook (about 50 seconds each, about 2 hours on four processes) and a compact daily
  record instead of a full copy of each file every day.
