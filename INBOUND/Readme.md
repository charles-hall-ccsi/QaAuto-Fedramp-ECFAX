"# QaAuto-Fedramp-Inbound" 

#### For LOCAL Test Execution,

clone the project to your local. Run command : npm install.

Rename .env_sample to .env.

Set NODE_ENV to the environment you want to run the suite against. All environments are defined in the config folder.  
eg NODE_ENV='gctest'

If you are going to fetch the API tokens from SSM parameters in AWS, comment the line   
#GET_FROM_ENV = true  
If you are going to provide API tokens locally in the .env file, uncomment the line  
GET_FROM_ENV = true  
and set the tokens INBOUND_EAPI_ACCESS_TOKEN, INBOUND_FSTOR_ACCESS_TOKEN, INBOUND_IRIS_ACCESS_TOKEN, INBOUND_USAGE_ACCESS_TOKEN, INBOUND_ACCOUNT_CONFIG_ACCESS_TOKEN  
Update **FreeSwitch** Host, User and Password details: FSSEND_HOST, FSSEND_USER, FSSEND_PASSWORD  

Update the test plan id and test run id of the suite created in testrail for the particular release or run. eg  
TESTRAIL_PLAN_ID=10301  
TESTRAIL_RUN_ID=12537  

In case you are executing in Prod or Preprod, update all url and account details in the config >> gcprod.js/ gcpreprod.js files.  

To execute Smoke suite, run command : npm run smoke_prod  
To execute Enitre suite with pdf comparison for the fax files, run command : npm run all_with_pdfcomp  
To execute Enitre suite with tiff comparison for the fax files, run command : npm run all_with_tiffcomp  
To execute Functional suite with pdf comparison for the fax files, run command : npm run func_with_pdfcomp  
To execute Functional suite with tiff comparison for the fax files, run command : npm run func_with_tiffcomp  
To execute a particular script add .only besides describe() or it(). describe.only() or it.only(). run command : npm run all  

IMPORTANT : If the suite is doing to perform tiff comparison, Update helpers >> common_libs >> index.js file. Comment lines  
const canvas = require('canvas');  
canvas,  


----------------------------------------------------------------------------------------------
----------------------------------------------------------------------------------------------


#### To execute scripts in AWS CODE PIPELINE,

If there is no code change to the automation scripts, follow from Step 4-a.

1. Update "version" in the package.json file -> Commit to Github, Review and Merge to main branch.

2. On Onelogin page, click on **Faxops Jenkins (Ivalice)** and navigate to -> qaauto -> usw2_dev_qaauto_qaauto-inbound-tester_build -> Build Now

3. On Onelogin page, click on **JFrog Artifactory** and navigate to -> Artifacts -> npm > .npm > qaauto-inbound-tester -> Verify qaauto-inbound-tester-<package-version>.json is present

4. In AWS, Navigate to System Manager -> **Parameter Store** ->  
a.  
Update/ Make sure the package version to the latest <package-version> for below parameters  
/dev/usgw1/qaauto/dev-inbound-tester-smoke/package_version  
/dev/usgw1/qaauto/dev-inbound-tester-all/package_version  
/dev/usgw1/qaauto/test-inbound-tester-smoke/package_version  
/dev/usgw1/qaauto/test-inbound-tester-all/package_version  
b.  
Make sure npm_run_targets are correct. Expected values for below params:  
/dev/usgw1/qaauto/dev-inbound-tester-smoke/npm_run_target  : smoke_prod  
/dev/usgw1/qaauto/dev-inbound-tester-all/npm_run_target    : all_with_pdfcomp  
/dev/usgw1/qaauto/test-inbound-tester-smoke/npm_run_target : smoke_prod  
/dev/usgw1/qaauto/test-inbound-tester-all/npm_run_target   : all_with_pdfcomp  
c.  
Update API access tokens (for GCTest env)  
/dev/usgw1/qaauto/common/inbound_iris_access_token_test  
/dev/usgw1/qaauto/common/inbound_eapi_access_token_test  
/dev/usgw1/qaauto/common/inbound_account_config_access_token_test  
/dev/usgw1/qaauto/common/inbound_fstor_access_token_test  
/dev/usgw1/qaauto/common/inbound_usage_access_token_test  
For GCDev env, SSM parameter names are same as above without the _test  

5. Navigate to **Code Pipeline** ->  
For Smoke Test :-> dev_qaauto_test-inbound-tester-smoke_usgw1_build (GCTest env) , dev_qaauto_dev-inbound-tester-smoke_usgw1_build (GCDev env)  
For Regression Test :-> dev_qaauto_test-inbound-tester-all_usgw1_build (GCTest env) , dev_qaauto_dev-inbound-tester-all_usgw1_build (GCDev env)  
-> Release Change -> Release -> click on Details on the Build section to see the logs

6. Click on Reports tab and analyze the results.

7. To **update results to Testrail**,  
Navigate to S3 -> dev-qaauto-artifacts-usgw1 -> dev_qaauto_test-inbo/ (GCTest env) , dev_qaauto_dev-inbou/ (GCDev env) -> BuildArtif/ -> click on folder created today and Download and unzip it.  
Go to Jenkins : http://ci_master.test.j2noc.com:8080/ -> Fedramp ALL -> FEDRAMP-Result-Upload-To-TestRail -> Build with Parameters -> Enter Testrail RUN ID [ without R ], upload testrail.json file from the folder -> Build  

Important Note : **FreeSwitch** fssend.js test scripts will not be executed successfully on AWS code pipeline as SSH server is not accessible.