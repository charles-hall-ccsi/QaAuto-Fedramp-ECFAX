# Overview
This repo contains integration tests for the ACS API. The tests are written in javascript (NodeJS+mocha).

## Before start
Clone the repo:
```
$ git clone git@github.com:J2Global-Fax/QaAuto-Fedramp-ACS.git
$ cd QaAuto-Fedramp-ACS
```
Create a local copy of .env-sample file:
```
$ cp .env-sample .env
```
Fill in at least required environment variables:
```
# .env
NODE_ENV=gcdev // possible values are 'gcdev' and 'gctest'. This env variable is not needed at all if you run the tests against locally running ACS API
ACCOUNT_CONFIG_API_TOKEN=''
```

### Running of the tests without a Docker

#### Preconditions:
- Node.js 16.13.0 or higher must be installed
#### Install dependencies: 
```
$ npm install
```
#### Run the tests:
```
$ npm run smoke
$ npm run regression
```
#### Where to find results
Tests execution results can be found in `reports` folder


### Running of the tests inside a Docker container

#### Preconditions:
- Docker must be up and running on your machine

#### build an image:
```
$ docker build -t acstestimage . 
```
#### Run the tests:
```
$ docker run --env-file=.env -v $HOME/{host_report_folder}:/QaAutomation-ACS/reports --rm acstestimage
```
NOTE: you'll need to replace `{host_report_folder}` with whatever folder name you want execution results to be placed into
