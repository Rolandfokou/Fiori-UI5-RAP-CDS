sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("project4.controller.View1", {

        onInit: function () {
            this._sSelectedTabKey = "All";
        },

        formatStatusState: function (sDocumentStatus) {
            const sValue = (sDocumentStatus || "").trim().toLowerCase();

            if (sValue === "vorerfasst") {
                return "Success";
            }

            if (sValue === "gelöscht") {
                return "Error";
            }

            return "None";
        },

        onFilterSelect: function (oEvent) {
            this._sSelectedTabKey = oEvent.getParameter("key");
            this._applyServerFilters();
        },

        onSearch: function () {
            this._applyServerFilters();
        },

        _applyServerFilters: function () {
            const oTable = this.byId("table");
            const oBinding = oTable.getBinding("items");

            if (!oBinding) {
                return;
            }

            const aFilters = [];
            const sKey = this._sSelectedTabKey || "All";
            const sQuery = (this.byId("filterID").getValue() || "").trim();

            if (sKey === "Vorerfasst") {
                aFilters.push(
                    new Filter("DocumentStatus", FilterOperator.EQ, "Vorerfasst")
                );
            } else if (sKey === "Open") {
                aFilters.push(
                    new Filter({
                        filters: [
                            new Filter("DocumentStatus", FilterOperator.EQ, ""),
                            new Filter("DocumentStatus", FilterOperator.EQ, null)
                        ],
                        and: false
                    })
                );
            } else if (sKey === "Error") {
                aFilters.push(
                    new Filter("DocumentStatus", FilterOperator.EQ, "Gelöscht")
                );
            }

            if (sQuery) {
                aFilters.push(
                    new Filter("AnmerkungsID", FilterOperator.Contains, sQuery)
                );
            }

            oBinding.filter(aFilters);
        },

        onAnmerkungsPress: function (oEvent) {
            const sId = oEvent.getSource().getBindingContext().getProperty("AnmerkungsID");

            this.getOwnerComponent().getRouter().navTo("RouteDetail", {
                anmerkungsId: sId
            });
        }
    });
});