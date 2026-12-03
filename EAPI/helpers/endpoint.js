const endpoint = {
  faxServices: {},
  fstor: {},
  opensearch: {},
  coverpage: {},
  identity: {}
};

endpoint.identity.mintToken = '/services/mint_user_token';

endpoint.faxServices.faxes = '/faxes';
endpoint.faxServices.faxesReceived = '/faxes/received';
endpoint.faxServices.faxesSent = '/faxes/sent';
endpoint.faxServices.faxesFaxIdMetadata = '/faxes/{faxId}/metadata';
endpoint.faxServices.faxesFaxIdImage = '/faxes/{faxId}/image';
endpoint.faxServices.health = '/status/health';
endpoint.faxServices.tokens = '/tokens';
endpoint.faxServices.status = '/status/info';
endpoint.faxServices.notifyPing = '/notify/ping';
endpoint.faxServices.faxesFaxId = '/faxes/{faxId}';
endpoint.faxServices.faxesMetadata = '/faxes/metadata';
endpoint.faxServices.fullauthtoken = '/session/fullauthtoken';

endpoint.fstor.receivedFaxes = '/receivedfaxes';
endpoint.fstor.sentfaxes = '/sentfaxes';
endpoint.fstor.tokens = '/token';

endpoint.faxServices.notify = '/notify/notifications';

endpoint.opensearch = '/search';

endpoint.faxServices.notify = '/notify/notifications';
endpoint.faxServices.attributes = '/attributes';

endpoint.faxServices.contacts = '/addressbook/contacts';
endpoint.faxServices.contactId = '/addressbook/contacts/{contactId}';
endpoint.faxServices.contactsCount = '/addressbook/contacts/count';
endpoint.faxServices.addressbook = '/addressbook/{addressBookId}';
endpoint.coverpage.createTemplate = '/coverpages/template';
endpoint.coverpage.getCoverPageTemplateFile = '/coverpages/template/{templateId}';
endpoint.coverpage.updateCoverPage = '/coverpages/template/{templateId}';
endpoint.coverpage.deleteCoverPage ='/coverpages/template/{templateId}';
endpoint.coverpage.assignCoverPageToPrinciple ='/coverpages/template/';
endpoint.coverpage.ListCoverpageByPriciple = '/coverpages/template/principal/{principalId}';
endpoint.coverpage.ListCoverpagesByPriciple = '/coverpages/template/principal/{principalId}/all';
endpoint.coverpage.ListAllCoverpageByPrinciple ='/coverpages/template/principal/'
endpoint.coverpage.assignCoverPageToAccount = '/coverpages/template/';
endpoint.coverpage.assignCoverPageToTenent = '/coverpages/template/{templateId}/assigntotenant';
endpoint.coverpage.ListCoverpageByAccount = '/coverpages/template/account/{accountId}';
endpoint.coverpage.getCoverPage = '/coverpages';
endpoint.coverpage.getCoverPageForTemplate = '/coverpages/{templateId}';

endpoint.susbscriptiongenericattributes = '/subscriptions/{subscription_id}/attributes';
endpoint.principalAttributes = '/principals/{principal_id}/attributes';
endpoint.subscriptions = '/subscriptions/';



module.exports = endpoint;
