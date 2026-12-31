sap.ui.define([
    "sap/ui/base/Object",
    "sap/m/MessageBox",

], function (BaseObject, MessageBox) {
    "use strict";

    const WORKFLOW_API_CONFIG = {
        tokenUrl: "https://smridevelopment-p58jrno5.authentication.us10.hana.ondemand.com/oauth/token",
        apiBaseUrl: "https://smri.test.apimanagement.us10.hana.ondemand.com/public/workflow/rest/v1",
        clientId: "sb-aace7be3-eff2-408c-87a4-b111b1e7b899!b290103|xsuaa!b49390",
        clientSecret: "2f0ec92e-3426-4bf2-be68-dac3eb003c67$keLJTomBqi8-_z0mSaG8mFXeF8uW6O7fy3uVwxzD0Dc="
    };

    const DOCUMENT_API_CONFIG = {
        tokenUrl: "https://smridevelopment-p58jrno5.authentication.us10.hana.ondemand.com/oauth/token",
        path: "/GetObject/browser/ff4f4565-45b3-4852-ba7c-79e72cb23b20/root?objectId=",
        clientId: "sb-22aa9779-ebbd-4108-8ebc-0118e72dee21!b290103|dox-xsuaa-std-production!b9505",
        clientSecret: "72dbaf2e-634c-4f27-ad99-1f8037cd377b$CLbDAFYqeqr8ZtSeHWu-0ToZRU9H5VGLZWY6EC_L8PY="
    };
    const DASHBOARD_API_CONFIG = {
        tokenUrl: "https://smridevelopment-p58jrno5.authentication.us10.hana.ondemand.com/oauth/token",
        apiUrl: "https://smri.test.apimanagement.us10.hana.ondemand.com/processor/IMS_H",
        clientId: "sb-zbtp_cap_ims_db_main_v1!t290103",
        clientSecret: "1371283f-32d8-4c56-8c1b-c8bd928a5680$uZqw8pTZgHXnwBcUbc5bJkkUeXTNlLt8YCFAg2Ks8NI="
    };

    return BaseObject.extend("invoice01_dev.service.WorkflowService", {

        getOAuthToken: function (config = WORKFLOW_API_CONFIG) {
            return new Promise((resolve, reject) => {
                const formData = new URLSearchParams();
                formData.append("client_id", config.clientId);
                formData.append("client_secret", config.clientSecret);
                formData.append("grant_type", "client_credentials");

                fetch(config.tokenUrl, {
                    method: "POST",
                    headers: { "Content-Type": "application/x-www-form-urlencoded" },
                    body: formData.toString()
                })
                    .then(response => response.ok ? response.json() : response.text().then(text => {
                        throw new Error(`Token request failed: ${response.status}, ${text}`);
                    }))
                    .then(data => data.access_token ? resolve(data.access_token) : reject("No access token received"))
                    .catch(error => {
                        console.error("Token error:", error);
                        reject(error.message || "Failed to obtain token");
                    });
            });
        },

        // ==============================
        // Dashboard API - Load All Invoices
        // ==============================
        getDashboardData: function () {
            return new Promise((resolve, reject) => {
                // Step 1: Get OAuth Token for Dashboard API
                this.getOAuthToken(DASHBOARD_API_CONFIG)
                    .then(token => {
                        // Step 2: Call Dashboard API with Access Token
                        return fetch(DASHBOARD_API_CONFIG.apiUrl, {
                            method: "GET",
                            headers: {
                                "Authorization": "Bearer " + token,
                                "Content-Type": "application/json"
                            }
                        });
                    })
                    .then(response => {
                        if (!response.ok) {
                            return response.text().then(text => {
                                throw new Error(`Failed to fetch dashboard data: ${response.status}, ${text}`);
                            });
                        }
                        return response.json();
                    })
                    .then(data => {
                        console.log("Dashboard API Response:", data);
                        resolve(data);
                    })
                    .catch(error => {
                        console.error("Dashboard API Error:", error);
                        reject(error.message || "Failed to load dashboard data");
                    });
            });
        },

        getInvoiceData: function (sInstanceId) {
            if (!sInstanceId) return Promise.reject("No workflowInstanceId provided.");

            const sUrl = `${WORKFLOW_API_CONFIG.apiBaseUrl}/workflow-instances/${sInstanceId}/context`;

            return this.getOAuthToken()
                .then(token => fetch(sUrl, {
                    method: "GET",
                    headers: {
                        "Authorization": "Bearer " + token
                    }
                }))
                .then(response => {
                    if (!response.ok) {
                        return response.text().then(text => {
                            throw new Error(`Failed to fetch workflow context: ${response.status}, ${text}`);
                        });
                    }
                    return response.json();
                })
                .then(data => {
                    // Determine which action endpoints to use based on amendedcount
                    const amendedCount = data?.custom?.amendedcount;
                    const awaitpo = data?.custom?.awaitpo;
                    let extractDataAction, validateInvoiceAction;

                    if (amendedCount === "2" && awaitpo === "true") {
                        extractDataAction = "action_post_postHttpFetchExtractedData_10";
                        validateInvoiceAction = "action_post_postHttpValidateInvoice_1";
                    }
                    else if (amendedCount === "2") {
                        extractDataAction = "action_post_postHttpFetchExtractedData_12";
                        validateInvoiceAction = "action_post_postHttpValidateInvoice_4";

                    } else if (amendedCount === "3") {
                        extractDataAction = "action_post_postHttpFetchExtractedData_13";
                        validateInvoiceAction = "action_post_postHttpValidateInvoice_5";

                    } else {
                        // Default to amendedcount=1 or fallback
                        extractDataAction = "action_post_postHttpFetchExtractedData_1";
                        validateInvoiceAction = "action_post_postHttpValidateInvoice_1";
                    }


                    const result = {
                        compliance: data?.startEvent,
                        custom: data?.custom || {},
                        invoiceHeader: data?.[extractDataAction]?.result?.invoiceHeader || {},
                        invoiceLineItems: data?.[extractDataAction]?.result?.invoiceLineItems || [],
                        headerFieldsConfidence: data?.[extractDataAction]?.result?.extractionMetadata?.headerFieldsConfidence || {},
                        lineItemsConfidence: data?.[extractDataAction]?.result?.extractionMetadata?.lineItemsConfidence || [],
                        sapValidation: {
                            message: data?.custom?.message || "",
                            sapPO: data?.[validateInvoiceAction]?.result?.PONumber || "",
                            grossAmountSAP: data?.[validateInvoiceAction]?.result?.GrossAmount || "",
                            taxType: data?.[validateInvoiceAction]?.result?.TaxType || "",
                            vendorID: data?.[validateInvoiceAction]?.result?.VendorNumber || "",
                            vendorCode: data?.[validateInvoiceAction]?.result?.VendorCode || "",
                            companyCode: data?.[validateInvoiceAction]?.result?.CompanyCode || ""
                        }
                    };

                    console.log("Fetched invoice data:", result);
                    return result;
                })
                .catch(error => {
                    console.error("Error fetching invoice data:", error);
                    throw error;
                });
        },

        getInvoiceFolderId: function (sInstanceId) {
            if (!sInstanceId) return Promise.reject("No workflowInstanceId provided.");

            const sUrl = `${WORKFLOW_API_CONFIG.apiBaseUrl}/workflow-instances/${sInstanceId}/context`;

            return this.getOAuthToken()
                .then(token => fetch(sUrl, {
                    method: "GET",
                    headers: {
                        "Authorization": "Bearer " + token
                    }
                }))
                .then(response => {
                    if (!response.ok) {
                        return response.text().then(text => {
                            throw new Error(`Failed to fetch workflow context: ${response.status}, ${text}`);
                        });
                    }
                    return response.json();
                })
                .then(data => {
                    // const folderId = data?.startEvent?.invoice?.replace("spa-res:cmis:folderid:", "");
                    let folderId = data?.startEvent?.invoice?.replace("spa-res:cmis:folderid:", "");

                    // If not found, then take from startEvent.ims_sftp_inputs.folderId
                    if (!folderId) {
                        folderId = data?.startEvent?.ims_sftp_inputs?.folderId?.replace("spa-res:cmis:folderid:", "");
                    }

                    // console.log("Fetched folder ID:", folderId);
                    return folderId;
                })
                .catch(error => {
                    console.error("Error fetching folder ID:", error);
                    throw error;
                });
        },

        getInvoiceFileId: function (folderId) {
            if (!folderId) return Promise.reject("No folderId provided");

            const url = `https://smri.test.apimanagement.us10.hana.ondemand.com${DOCUMENT_API_CONFIG.path}${encodeURIComponent(folderId)}`;

            return this.getOAuthToken(DOCUMENT_API_CONFIG)
                .then(token => fetch(url, {
                    method: "GET",
                    headers: {
                        "Authorization": "Bearer " + token
                    }
                }))
                .then(response => {
                    if (!response.ok) {
                        return response.text().then(text => {
                            throw new Error(`Failed to fetch file ID: ${response.status}, ${text}`);
                        });
                    }
                    return response.json();
                })
                .then(data => {
                    const fileId = data.objects?.[0]?.object?.properties?.["cmis:objectId"]?.value;
                    if (!fileId) throw new Error("File ID not found in folder response");
                    console.log("Fetched file ID:", fileId);
                    return fileId;
                })
                .catch(error => {
                    console.error("Error fetching file ID:", error);
                    throw error;
                });
        },

        viewInvoicePdf: function (sInstanceId) {
            return this.getInvoiceFolderId(sInstanceId)
                .then(folderId => this.getInvoiceFileId(folderId))
                .then(fileId => {
                    const fileUrl = `https://smri.test.apimanagement.us10.hana.ondemand.com${DOCUMENT_API_CONFIG.path}${encodeURIComponent(fileId)}`;
                    return this.getOAuthToken(DOCUMENT_API_CONFIG)
                        .then(token => fetch(fileUrl, {
                            method: "GET",
                            headers: {
                                "Authorization": "Bearer " + token
                            }
                        }))
                        .then(response => {
                            if (!response.ok) {
                                return response.text().then(text => {
                                    throw new Error(`Failed to fetch PDF: ${response.status}, ${text}`);
                                });
                            }
                            return response.blob();
                        })
                        .then(blob => {
                            const url = window.URL.createObjectURL(blob);
                            window.open(url, "_blank");
                            window.URL.revokeObjectURL(url);
                        });
                })
                .catch(err => {
                    console.error("Error viewing invoice:", err);
                    MessageBox.error("Unable to view invoice PDF: " + err.message, {
                        title: "Error"
                    });
                });
        },

        getTaskInstanceId: function (sInstanceId) {
            if (!sInstanceId) return Promise.reject("No workflowInstanceId provided.");

            const sUrl = `${WORKFLOW_API_CONFIG.apiBaseUrl}/task-instances?workflowInstanceId=${sInstanceId}`;

            return this.getOAuthToken()
                .then(token => fetch(sUrl, {
                    method: "GET",
                    headers: {
                        "Authorization": "Bearer " + token
                    }
                }))
                .then(response => response.ok ? response.json() : response.text().then(text => {
                    throw new Error(`Failed to fetch task instances: ${response.status}, ${text}`);
                }))
                .then(tasks => {
                    // console.log("Fetched task instances:", tasks);
                    const oTask = tasks.find(task => task.status === "READY" && task.activityId === "form_userAmendmentForm_3");
                    if (!oTask) {
                        // Create a special error object to identify this specific case
                        const error = new Error("TASK_NOT_READY");
                        error.code = "TASK_NOT_READY";
                        throw error;
                    }
                    return oTask.id;
                })
                .catch(error => {
                    console.error("Error fetching task instances:", error);
                    throw error;
                });
        },

        submitInvoice: function (formData, decision, sInstanceId, successMessage) {
            if (!sInstanceId) return Promise.reject("No workflowInstanceId provided.");

            return this.getTaskInstanceId(sInstanceId)
                .then(taskId => {
                    const apiUrl = `${WORKFLOW_API_CONFIG.apiBaseUrl}/task-instances/${taskId}`;

                    const patchPayload = {
                        status: "COMPLETED",
                        decision: decision,
                        context: formData
                    };

                    return this.getOAuthToken()
                        .then(token => fetch(apiUrl, {
                            method: "PATCH",
                            headers: {
                                "Authorization": "Bearer " + token,
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify(patchPayload)
                        }))
                        .then(response => {
                            if (!response.ok) {
                                return response.text().then(text => {
                                    throw new Error(`Failed to submit invoice: ${response.status}, ${text}`);
                                });
                            }
                            if (response.status === 204) {
                                return null;
                            }
                            return response.json();
                        })
                        .then(data => {
                            return {
                                success: true,
                                message: successMessage,
                                data
                            };
                        });
                })
                .catch(error => {
                    console.error(`Error submitting invoice:`, error);
                    throw error;
                });
        },

        awaitPO: function (formData, sInstanceId, onSuccessCallback) {
            if (!sInstanceId) return Promise.reject("No workflowInstanceId provided.");

            return this.getTaskInstanceId(sInstanceId)
                .then(taskId => {
                    const apiUrl = `${WORKFLOW_API_CONFIG.apiBaseUrl}/task-instances/${taskId}`;

                    const patchPayload = {
                        status: "COMPLETED",
                        decision: "reject",
                        context: {
                            ...formData,
                            newDropdown: "Await PO"
                        }
                    };

                    console.log("Submitting Await PO with payload:", patchPayload);

                    return this.getOAuthToken()
                        .then(token => fetch(apiUrl, {
                            method: "PATCH",
                            headers: {
                                "Authorization": "Bearer " + token,
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify(patchPayload)
                        }))
                        .then(response => {
                            if (!response.ok) {
                                return response.text().then(text => {
                                    throw new Error(`Failed to await PO: ${response.status}, ${text}`);
                                });
                            }
                            if (response.status === 204) {
                                return null;
                            }
                            return response.json();
                        })
                        .then(data => {
                            return new Promise((resolve) => {
                                MessageBox.success("Invoice Request subjected to Await PO creation.", {
                                    title: "Success",
                                    onClose: function () {
                                        if (onSuccessCallback) {
                                            onSuccessCallback();
                                        }
                                        resolve({
                                            success: true,
                                            message: "Invoice Request subjected to Await PO creation.",
                                            data
                                        });
                                    }
                                });
                            });
                        });
                })
                .catch(error => {
                    console.error("Error submitting Await PO:", error);
                    MessageBox.error("Failed to submit Await PO: " + error.message, {
                        title: "Error"
                    });
                    throw error;
                });
        },

        cancelInvoice: function (formData, sInstanceId, onSuccessCallback) {
            if (!sInstanceId) return Promise.reject("No workflowInstanceId provided.");

            return this.getTaskInstanceId(sInstanceId)
                .then(taskId => {
                    const apiUrl = `${WORKFLOW_API_CONFIG.apiBaseUrl}/task-instances/${taskId}`;

                    const patchPayload = {
                        status: "COMPLETED",
                        decision: "reject",
                        context: {
                            ...formData,
                            newDropdown: "Cancel"
                        }
                    };

                    console.log("Submitting Cancel with payload:", patchPayload);

                    return this.getOAuthToken()
                        .then(token => fetch(apiUrl, {
                            method: "PATCH",
                            headers: {
                                "Authorization": "Bearer " + token,
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify(patchPayload)
                        }))
                        .then(response => {
                            if (!response.ok) {
                                return response.text().then(text => {
                                    throw new Error(`Failed to cancel invoice: ${response.status}, ${text}`);
                                });
                            }
                            if (response.status === 204) {
                                return null;
                            }
                            return response.json();
                        })
                        .then(data => {
                            return new Promise((resolve) => {
                                MessageBox.success("Invoice Request Cancelled successfully.", {
                                    title: "Success",
                                    onClose: function () {
                                        if (onSuccessCallback) {
                                            onSuccessCallback();
                                        }
                                        resolve({
                                            success: true,
                                            message: "Invoice Request Cancelled successfully.",
                                            data
                                        });
                                    }
                                });
                            });
                        });
                })
                .catch(error => {
                    console.error("Error cancelling invoice:", error);
                    MessageBox.error("Failed to cancel invoice: " + error.message, {
                        title: "Error"
                    });
                    throw error;
                });
        },

    });
});