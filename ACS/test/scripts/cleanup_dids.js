const IdentityAPI = require('../../helpers/apis/Identity/1.1');
const AcsAPI = require('../../helpers/apis/ACS/1.1');
const AcsDbCrudAPI = require('../../helpers/apis/ACS/1.1/db_crud_operations');
const { lodash: { some } } = require('../../helpers/common_libs');

const acsAPI = new AcsAPI();
const acsDbCrudAPI = new AcsDbCrudAPI();
const identityAPI = new IdentityAPI();

// the script is disabled to not run it accidentally
xdescribe('Cleanup DIDs @cleanup_dids', () => {
  let allFaxnumbers;

  before('get all fax numbers', async () => {
    allFaxnumbers = await acsDbCrudAPI.getAllFaxnumbers();
  });

  it('cleanup the DIDs if related subscriptions are not in use', async () => {
    const parallelProcessingBatchSize = 10;

    while (allFaxnumbers.length) {
      const batch = allFaxnumbers.splice(0, parallelProcessingBatchSize);

      // eslint-disable-next-line no-await-in-loop
      await Promise.all(batch.map(async faxNumber => {
        const didNumber = faxNumber.fax_number.toString();
        console.log(`Start processing DID: ${didNumber} (status: ${faxNumber.status})`);

        if (
          didNumber.length < 10 ||
          didNumber.length > 11 ||
          didNumber.endsWith('000000') ||
          didNumber.startsWith('12345') ||
          didNumber.startsWith('9999') ||
          didNumber.startsWith('888') ||
          didNumber.startsWith('866') ||
          didNumber.startsWith('123123') ||
          didNumber.startsWith('321321') ||
          didNumber.startsWith('23213') ||
          didNumber.startsWith('231232')
        ) {
          console.log(`DID number (${didNumber}): does not look to be a valid DID and will be deleted. Let's check if it has any relations and delete them first.`);

          const getSubscriptionsByFaxnumberResponse = await acsDbCrudAPI.getSubscriptionsByFaxnumber(didNumber);
          // eslint-disable-next-line no-underscore-dangle
          const dbSubscriptions = getSubscriptionsByFaxnumberResponse.body && getSubscriptionsByFaxnumberResponse.body._embedded && getSubscriptionsByFaxnumberResponse.body._embedded.db_subscriptions;

          if (!dbSubscriptions.length) {
            console.log(`DID number (${didNumber}): does not have any associated subscriptions`);
          } else {
            console.log(`DID number (${didNumber}): has some associated subscriptions. Let's delete all of them`);
          }

          await Promise.all(dbSubscriptions.map(async subscription => {
            const getPrincipalSubscriptionsBySubscriptionIdResponse = await acsDbCrudAPI.getPrincipalSubscriptionsBySubscriptionId({ subscriptionId: subscription.subscription_id });
            // eslint-disable-next-line no-underscore-dangle
            const dbPrincipalSubscriptions = getPrincipalSubscriptionsBySubscriptionIdResponse.body && getPrincipalSubscriptionsBySubscriptionIdResponse.body._embedded && getPrincipalSubscriptionsBySubscriptionIdResponse.body._embedded.db_principal_subscriptions;
            await Promise.all(dbPrincipalSubscriptions.map(async principalSubscription => {
              console.log(`DID number (${didNumber}): subscription_id: ${subscription.subscription_id}: principal_subscription_id: ${principalSubscription.principal_subscription_id}: deleting principal_subscription record`);
              return acsDbCrudAPI.deletePrincipalSubscriptionById({ principalSubscriptionId: principalSubscription.principal_subscription_id });
            }));

            const getSubscriptionFaxnumbersBySubscriptionIdResponse = await acsDbCrudAPI.getSubscriptionFaxnumbersBySubscriptionId({ subscriptionId: subscription.subscription_id });
            // eslint-disable-next-line no-underscore-dangle
            const dbSubscriptionFaxnumbers = getSubscriptionFaxnumbersBySubscriptionIdResponse.body && getSubscriptionFaxnumbersBySubscriptionIdResponse.body._embedded && getSubscriptionFaxnumbersBySubscriptionIdResponse.body._embedded.db_subscription_faxnumbers;
            await Promise.all(dbSubscriptionFaxnumbers.map(async subscriptionFaxnumber => {
              console.log(`DID number (${didNumber}): subscription_id: ${subscription.subscription_id}: subscription_faxnumber_id: ${subscriptionFaxnumber.subscription_faxnumber_id}: deleting subscription_faxnumber record`);
              return acsDbCrudAPI.deleteSubscriptionFaxnumberById({ subscriptionFaxnumberId: subscriptionFaxnumber.subscription_faxnumber_id });
            }));

            console.log(`DID number (${didNumber}): subscription_id: ${subscription.subscription_id}: deleting subscription record`);
            return acsDbCrudAPI.deleteSubscriptionById({ subscriptionId: subscription.subscription_id });
          }));

          console.log(`DID number (${didNumber}): faxnumber_id: ${faxNumber.faxnumber_id}: deleting fax number record`);
          await acsDbCrudAPI.deleteFaxnumberById({ faxnumberId: faxNumber.faxnumber_id });
          return Promise.resolve();
        }

        if (faxNumber.status === 'RECYCLING') {
          console.log(`DID number (${didNumber}): making the DID AVAILABLE again...`);
          await acsAPI.postFaxnumberReset({ faxnumberId: faxNumber.faxnumber_id, allowErrors: true, logs: false });
          return Promise.resolve();
        }

        if (faxNumber.status === 'ASSIGNED') {

          // 423 DIDs are new and there may be some users who have not yet had time to start using their account so we don't need to cleanup these DIDs yet
          if (didNumber.startsWith('1423') || didNumber.startsWith('423')) {
            return Promise.resolve();
          }

          console.log(`DID number (${didNumber}): status: ASSIGNED. Let's check if it's in use`);

          const getActiveSubscriptionsByFaxnumberResponse = await acsDbCrudAPI.getActiveSubscriptionsByFaxnumber(didNumber);
          // eslint-disable-next-line no-underscore-dangle
          const dbActiveSubscriptions = getActiveSubscriptionsByFaxnumberResponse.body && getActiveSubscriptionsByFaxnumberResponse.body._embedded && getActiveSubscriptionsByFaxnumberResponse.body._embedded.db_subscriptions;

          if (!dbActiveSubscriptions.length) {
            console.log(`DID number (${didNumber}): there are no subscription using this DID. Let's make it AVAILABLE again...`);
            await acsDbCrudAPI.patchFaxnumberById({ faxnumberId: faxNumber.faxnumber_id, payload: { status: 'AVAILABLE' } });
            return Promise.resolve();
          }

          if (dbActiveSubscriptions.length > 1) {
            console.log(`DID number (${didNumber}): is assigned to more than 1 active subscriptions. That's not expected. Skipping cleanup for this DID...`);
            return Promise.resolve();
          }

          if (dbActiveSubscriptions.length) {
            const [subscription] = dbActiveSubscriptions;
            console.log(`DID number (${didNumber}): is in use by subscription_id: ${subscription.subscription_id}`);

            // eslint-disable-next-line no-await-in-loop
            const getActivePrincipalSubscriptionsBySubscriptionIdResponse = await acsDbCrudAPI.getActivePrincipalSubscriptionsBySubscriptionId(subscription.subscription_id);
            // eslint-disable-next-line no-underscore-dangle
            const dbActivePrincipalSubscriptions = getActivePrincipalSubscriptionsBySubscriptionIdResponse.body && getActivePrincipalSubscriptionsBySubscriptionIdResponse.body._embedded && getActivePrincipalSubscriptionsBySubscriptionIdResponse.body._embedded.db_principal_subscriptions;

            if (!dbActivePrincipalSubscriptions.length) {
              console.log(`DID number (${didNumber}): subscription_id: ${subscription.subscription_id}: there are no principals assigned`);
            }

            if (dbActivePrincipalSubscriptions.length) {
              console.log(`DID number (${didNumber}): subscription_id: ${subscription.subscription_id}: there are some principals assigned. Lets check if they ever logged in...`);
              // eslint-disable-next-line no-await-in-loop
              const principals = await Promise.all(dbActivePrincipalSubscriptions.map(({ principal_id: principalId }) => identityAPI.getPrincipal({ principalId, allowErrors: true, logs: false })))
                .then(responses => responses.map(i => i.body));

              if (some(principals, 'last_jwt_minted_ts')) {
                console.log(`DID number (${didNumber}): subscription_id: ${subscription.subscription_id}: is in active use by some of the assigned principals. Skipping cleanup for this DID...`);
                return Promise.resolve();
              }

              if (some(principals, ['subject_type', 'SERVICE'])) {
                console.log(`DID number (${didNumber}): subscription_id: ${subscription.subscription_id}: is in use by SERVICE principal. Skipping cleanup for this DID...`);
                return Promise.resolve();
              }

              console.log(`DID number (${didNumber}): subscription_id: ${subscription.subscription_id}: none of the assigned principals ever logged in. Let's remove all of them...`);

              // eslint-disable-next-line no-await-in-loop
              await Promise.all(dbActivePrincipalSubscriptions.map(({ subscription_id: subscriptionId, principal_id: principalId }) => {
                console.log(`DID number (${didNumber}): subscription_id: ${subscriptionId}: principal_id: ${principalId}: un-assigning the principal... `);
                return acsAPI.deleteSubscriptionPrincipal({ subscriptionId, principalId, allowErrors: true, logs: false });
              }));
            }

            console.log(`DID number (${didNumber}): subscription_id (${subscription.subscription_id}): deleting the subscription...`);
            await acsAPI.deleteSubscription({ subscriptionId: subscription.subscription_id, allowErrors: true, logs: false });
          }
          console.log(`DID number (${didNumber}): making the DID AVAILABLE again...`);
          await acsAPI.postFaxnumberReset({ faxnumberId: faxNumber.faxnumber_id, allowErrors: true, logs: false });
          return Promise.resolve();
        }
        return Promise.resolve();
      }));
    }
  });
});
