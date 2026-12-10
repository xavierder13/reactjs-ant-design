import axios from "../../api/axiosInstance";

// Generate Template → Download Sample (vueportal TemplateSampleController):
// the document type's template filled with example rows to follow, a
// READ ME sheet first; Import Data refuses the sample file.
// document_type: importDocumentTypes.js `value` (e.g. "nte", "compensation").
const templateSampleApi = {
  download: (documentType) => axios.post("/template_sample/download", { document_type: documentType }, { responseType: "blob" }),
};

export default templateSampleApi;
