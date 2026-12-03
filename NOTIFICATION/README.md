"# QaAuto-Fedramp-NotificationServices" 

## For LOCAL Test Execution,

clone the project to your local.

Rename file .env_sample to .env.

Set NODE_ENV to the environment you want to run the suite against. All environments are defined in the config folder.    
eg NODE_ENV='gctest'

If you are going to fetch the API tokens from SSM parameters in AWS, comment the line  
#GET_FROM_ENV = true  
If you are going to provide API tokens locally in the .env file, uncomment the line  
GET_FROM_ENV = true  
and set the tokens NOTIFICATION_FSTOR_ACCESS_TOKEN, ACCOUNT_CONFIG_ACCESS_TOKEN or NOTIFICATION_NOTIFY_ACCESS_TOKEN 

Update the test plan id and test run id of the suite created in testrail for the particular release or run. eg TESTRAIL_PLAN_ID=10301 TESTRAIL_RUN_ID=12537

In case you are executing in Prod or Preprod, update all url and account details in the config >> gcprod.js/ gcpreprod.js files.  

To execute Entire suite, run command : npm run all  
To execute Smoke suite, run command : npm run smoke  
To execute Functional suite, run command : npm run functional 


----------------------------------------------------------------------------------------------
----------------------------------------------------------------------------------------------


## To execute scripts in AWS CODE PIPELINE,

If there is no code change to the automation scripts, follow from Step 4-a.

1. Update "version" in the package.json file -> Commit to Github and merge with main branch.

2. On Onelogin page, click on **Faxops Jenkins (Ivalice)** and navigate to -> qaauto -> usw2_dev_qaauto_qaauto-notificationservices-tester_build -> Build Now

3. On Onelogin page, click on **JFrog Artifactory** and navigate to -> Artifacts -> npm > .npm > qaauto-notificationservices-tester -> Verify qaauto-notificationservices-tester-<package-version>.json is present

4. In AWS, Navigate to Systems Manager -> **Parameter Store** ->  
a.  
Update/Make sure the package version to the latest <package-version> for below parameters  
/dev/usgw1/qaauto/dev-notify-tester-smoke/package_version  
/dev/usgw1/qaauto/dev-notify-tester-all/package_version  
/dev/usgw1/qaauto/test-notify-tester-smoke/package_version  
/dev/usgw1/qaauto/test-notify-tester-all/package_version  
b.  
Make sure npm_run_targets are correct. Expected values for below params:  
/dev/usgw1/qaauto/dev-notify-tester-smoke/npm_run_target  : smoke  
/dev/usgw1/qaauto/dev-notify-tester-all/npm_run_target    : all  
/dev/usgw1/qaauto/test-notify-tester-smoke/npm_run_target : smoke  
/dev/usgw1/qaauto/test-notify-tester-all/npm_run_target   : all  
c.  
Update API access tokens (for GCTest env)
/dev/usgw1/qaauto/common/account_config_access_token_test  
/dev/usgw1/qaauto/common/notification_fstor_access_token_test  
/dev/usgw1/qaauto/common/notification_notify_access_token_test  
For GCDev env, SSM parameter names are same as above without the _test  

5. Navigate to **Code Pipeline** ->  
For Smoke Test :-> dev_qaauto_test-notify-tester-smoke_usgw1_build (GCTest env) , dev_qaauto_dev-notify-tester-smoke_usgw1_build (GCDev env)  
For Regression Test :-> dev_qaauto_test-notify-tester-all_usgw1_build (GCTest env) , dev_qaauto_dev-notify-tester-all_usgw1_build (GCDev env)  
-> Release Change -> Release -> click on Details on the Build section to see the logs

6. Click on Reports tab and analyze the results.

7. To **update results to Testrail**,
Navigate to S3 -> dev-qaauto-artifacts-usgw1 -> dev_qaauto_test-noti/ (GCTest env) , dev_qaauto_dev-notif/ (GCDev env) -> BuildArtif/ -> click on folder created today and Download and unzip it.  
Go to Jenkins : http://ci_master.test.j2noc.com:8080/ -> Fedramp ALL -> FEDRAMP-Result-Upload-To-TestRail -> Build with Parameters -> Enter Testrail RUN ID [ without R ], upload testrail.json file from the folder -> Build