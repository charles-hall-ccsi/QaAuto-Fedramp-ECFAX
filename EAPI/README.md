# Overview
Integration tests for ECFAX eAPI, AddressBook and CoverPage
The tests are written in javascript for NodeJS+mocha

### Preconditions:
What you should have installed and configured on your computer:
 1. Node.js 12.14.1 or higher must be installed
 2. Git

### Steps to run tests:
 1. Download project from GitHub:
    - `$ git clone git@github.com: J2Global-Fax/QaAuto-Fedramp-EnterpriseAPI.git`

 2. Install modules:
    - `$ npm install`

 3. Create a local copy of .env-sample file:
    - `$ cp .env-sample .env`
    and put all needed variables there
    
 4. Check the variables in config file for environment you are working on (folder config)

If you are going to fetch the API tokens from SSM parameters in AWS, comment the line
#GET_FROM_ENV = true
If you are going to provide API tokens locally in the .env file, uncomment the line  
GET_FROM_ENV = true

Update the test run id of the suite created in testrail for the particular release or run. eg TESTRAIL_RUN_ID=12537

```
// .env
AWS_SDK_LOAD_CONFIG=true
AWS_SDK_LOAD_CONFIG=1
AWS_PROFILE=OL_GC
AWS_REGION=us-gov-west-1

#Next variables are used to run tests via main.js
TESTRAIL_HOST=https://testrail.j2noc.com
TESTRAIL_CREDENTIALS_USR=
TESTRAIL_CREDENTIALS_PSW=
TESTRAIL_RUN_ID=

#Comment/uncomment (using #) variables depending on environment you are working on

#DEV ENV
NODE_ENV = gcdev
## If you are going to provide API tokens locally in the .env file, uncomment the line below
#GET_FROM_ENV = true   
EAPI_FSTOR_TOKEN =
## you need to specify ACCOUNT_CONFIG_API_TOKEN or EAPI_TOKEN
EAPI_TOKEN = 
ACS_ACCOUNT_TOKEN =
## you need to specify JWT_COVERPAGE if you are going to run coverpage test scripts
JWT_COVERPAGE =

#TEST ENV
NODE_ENV = gctest
## If you are going to provide API tokens locally in the .env file, uncomment the line below
#GET_FROM_ENV = true
EAPI_FSTOR_TOKEN =
## you need to specify ACCOUNT_CONFIG_API_TOKEN or EAPI_TOKEN
EAPI_TOKEN = 
ACS_ACCOUNT_TOKEN =
## you need to specify JWT_COVERPAGE if you are going to run coverpage test scripts
JWT_COVERPAGE =

# PRE-PROD or PROD ENV (set gcpreprod/gcprod env)
NODE_ENV = 
GET_FROM_ENV = true
EAPI_TOKEN =
FAX_NUMBER =

4. Run the tests. There are two possible ways:
    1. via mocha cli interface
       - `npm run ${test-suite-name}` // all available tests suites are listed below
    2. in the file package.json find "scripts" and run the required script from there 
   
5. Once the tests execution is finished you can find results on your local machine in `${project_root_dir}/mochawesome-report/` folder (mochawesome.html file)


#### Environment
possible values for `env`: gcdev, gctest, gcpreprod, gcprod

##### FedRamp eAPI available test suites::
```
sanity (to run sanity check)
smoke (to run smoke test scripts for eAPI. It is used for prod env as well)
cmd : "npm run smoke"
regression (to run all test scripts for eAPI)
cmd : "npm run regression"
preprod (to run test scripts in preprod env)
cmd : "npm run preprod"

smoke_addressbook_coverpage (to run smoke test scripts for address book and cover page)
cmd : "npm run smoke_addressbook_coverpage"
coverpage (to run all test scripts for cover page)
cmd : "npm run coverpage"
addressbook (to run all test scripts for addressbook)
cmd : "npm run addressbook"
```
