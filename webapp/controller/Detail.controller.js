sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/ui/core/BusyIndicator",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "../model/formatter",
    "sap/m/MessagePopover",
    "sap/m/MessageItem"
], function (Controller, History, JSONModel, MessageToast, BusyIndicator, Filter, FilterOperator, formatter, MessagePopover, MessageItem) {
    "use strict";

    return Controller.extend("project4.controller.Detail", {

        formatter: formatter,

        onInit: function () {
            this._sAnmerkungsID = "";

            this.getView().setModel(new JSONModel({
                items: [
                    { key: "EUR", text: "EUR" },
                    { key: "USD", text: "USD" },
                    { key: "CHF", text: "CHF" },
                    { key: "GBP", text: "GBP" }
                ]
            }), "currencies");

            this.getView().setModel(new JSONModel({
                AnmerkungsID: "",
                pdfSource: "",
                isEditable: true
            }), "view");

            this.oMessagePopover = new MessagePopover({
                items: {
                    path: "ZUI_MACCTX_PUSH_V4>_Messages",
                    template: new MessageItem({
                        type: {
                            path: "ZUI_MACCTX_PUSH_V4>MsgType",
                            formatter: function (sType) {
                                switch (sType) {
                                    case "E":
                                        return "Error";
                                    case "W":
                                        return "Warning";
                                    case "I":
                                        return "Information";
                                    default:
                                        return "Success";
                                }
                            }
                        },
                        title: "{ZUI_MACCTX_PUSH_V4>MsgText}",
                        description: "{ZUI_MACCTX_PUSH_V4>MsgText}"
                    })
                }
            });

            this.getView().byId("messagePopoverBtn").addDependent(this.oMessagePopover);

            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteDetail").attachPatternMatched(this._onObjectMatched, this);
        },

        handleMessagePopoverPress: function (oEvent) {
            this.oMessagePopover.toggle(oEvent.getSource());
        },

        _onObjectMatched: function (oEvent) {
            const oArguments = oEvent.getParameter("arguments");
            const sAnmerkungsID = oArguments.anmerkungsId;
            const oView = this.getView();
            const oViewModel = oView.getModel("view");

            oViewModel.setProperty("/AnmerkungsID", sAnmerkungsID);

            if (sAnmerkungsID) {
                let sServiceUrl = this.getOwnerComponent()
                    .getManifestEntry("/sap.app/dataSources/ZUI_MACCTX_VIEWER_V4/uri") || "";

                if (sServiceUrl && !sServiceUrl.endsWith("/")) {
                    sServiceUrl += "/";
                }

                const sPdfUrl = sServiceUrl + "Document('" + encodeURIComponent(sAnmerkungsID) + "')/Content";
                oViewModel.setProperty("/pdfSource", sPdfUrl);
            }

            const sPath = "/PushEntry('" + sAnmerkungsID + "')";

            oView.bindElement({
                path: sPath,
                model: "ZUI_MACCTX_PUSH_V4",
                parameters: {
                    "$expand": "_Messages"
                },
                events: {
                    dataRequested: function () {
                        oView.setBusy(true);
                    },
                    dataReceived: function () {
                        oView.setBusy(false);

                        const oContext = oView.getBindingContext("ZUI_MACCTX_PUSH_V4");
                        if (oContext) {
                            this.oMessagePopover.setBindingContext(oContext, "ZUI_MACCTX_PUSH_V4");

                            const oData = oContext.getObject();

                            const sStatus = oData.DocumentStatus;
                            const sStatusClean = sStatus ? sStatus.trim().toLowerCase() : "";
                            const bIsReadOnly = (sStatusClean === "parked" || sStatusClean === "vorerfasst");
                            oViewModel.setProperty("/isEditable", !bIsReadOnly);

                            this._fetchSupplierInfo(oData);
                        }
                    }.bind(this)
                }
            });
        },

        onSave: function () {
            const oView = this.getView();
            const oModel = oView.getModel("ZUI_MACCTX_PUSH_V4");
            const oContext = oView.getBindingContext("ZUI_MACCTX_PUSH_V4");

            if (!oContext) {
                return;
            }

            oView.setBusy(true);

            const oData = oContext.getObject();
            const oOperation = oModel.bindContext(
                "com.sap.gateway.srvd.zui_macctx_push_v4.v0001.editWorkflowData(...)",
                oContext
            );

            oOperation.setParameter("InvoiceId", oData.InvoiceId || "");
            oOperation.setParameter("DateIssue", oData.DateIssue || "");
            oOperation.setParameter("OrderId", oData.OrderId || "");
            oOperation.setParameter("Sender_Vat", oData.Sender_Vat || "");
            oOperation.setParameter("Iban", oData.Iban || "");
            oOperation.setParameter("Account_Num", oData.Account_Num || "");
            oOperation.setParameter("Amount_Due", oData.Amount_Due || "");
            oOperation.setParameter("Currency", oData.Currency || "");
            oOperation.setParameter("Total_Tax", oData.Total_Tax || "");
            oOperation.setParameter("Tax_Rate", oData.Tax_Rate || "");
            oOperation.setParameter("Doc_Type", oData.Doc_Type || "");

            oOperation.execute().then(function () {
                oView.setBusy(false);
                MessageToast.show("Data Successfully Applied!");
                oContext.refresh();
            }).catch(function (oError) {
                oView.setBusy(false);
                console.error("Save Error:", oError);
            });
        },

        _fetchSupplierInfo: function (oInvoiceData) {
            const sSenderVat = oInvoiceData.Sender_Vat;
            if (!sSenderVat) {
                return;
            }

            const oDataModel = this.getOwnerComponent().getModel("ZUI_MACCTX_PUSH_V4");
            const oContext = this.getView().getBindingContext("ZUI_MACCTX_PUSH_V4");

            const oListBinding = oDataModel.bindList("/PushEntry", undefined, undefined, [
                new Filter("Sender_Vat", FilterOperator.EQ, sSenderVat)
            ]);

            oListBinding.requestContexts(0, 1).then(function (aContexts) {
                if (aContexts.length > 0 && oContext) {
                    const oSupplier = aContexts[0].getObject();
                    oContext.setProperty("SupplierNummer", oSupplier.SupplierNummer);
                    oContext.setProperty("SupplierName", oSupplier.SupplierName);
                }
            }).catch(function (err) {
                console.error(err);
            });
        },

        onNavBack: function () {
            const oHistory = History.getInstance();
            if (oHistory.getPreviousHash() !== undefined) {
                window.history.go(-1);
            } else {
                this.getOwnerComponent().getRouter().navTo("RouteView1", {}, true);
            }
        },

        _parseLocaleNumberToBackend: function (sValue) {
            if (sValue === null || sValue === undefined || sValue === "") {
                return "";
            }

            return sValue
                .toString()
                .trim()
                .replace(/\s/g, "")
                .replace(/\./g, "")
                .replace(",", ".");
        },

        onDateChange: function (oEvent) {
            const oDP = oEvent.getSource();
            const oContext = oDP.getBindingContext("ZUI_MACCTX_PUSH_V4");

            if (oEvent.getParameter("valid") && oContext) {
                oContext.setProperty("DateIssue", oDP.getValue());
            } else if (oContext) {
                oDP.setValue(oContext.getProperty("DateIssue"));
                MessageToast.show("Format de date invalide");
            }
        },

        onAmountChange: function (oEvent) {
            const oInput = oEvent.getSource();
            const oContext = oInput.getBindingContext("ZUI_MACCTX_PUSH_V4");

            if (oContext) {
                const sBackendValue = this._parseLocaleNumberToBackend(oInput.getValue());
                oContext.setProperty("Amount_Due", sBackendValue);
            }
        },

        onTaxRateChange: function (oEvent) {
            const oInput = oEvent.getSource();
            const oContext = oInput.getBindingContext("ZUI_MACCTX_PUSH_V4");

            if (oContext) {
                const sBackendValue = this._parseLocaleNumberToBackend(oInput.getValue());
                oContext.setProperty("Tax_Rate", sBackendValue);
            }
        },

        onTotalTaxChange: function (oEvent) {
            const oInput = oEvent.getSource();
            const oContext = oInput.getBindingContext("ZUI_MACCTX_PUSH_V4");

            if (oContext) {
                const sBackendValue = this._parseLocaleNumberToBackend(oInput.getValue());
                oContext.setProperty("Total_Tax", sBackendValue);
            }
        }
    });
});