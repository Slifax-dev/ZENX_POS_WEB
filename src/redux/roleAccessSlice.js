import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  allowDiscount: false,
  allowPriceOverride: false,
  allowRefund: false,
};

const roleAccessSlice = createSlice({
  name: 'roleAccess',
  initialState,
  reducers: {
    setBillingAccessRole: (state, action) => {
      state.allowDiscount = Number(action.payload.allowDiscount) === 1;
      state.allowPriceOverride = Number(action.payload.allowPriceOverride) === 1;
      state.allowRefund = Number(action.payload.allowRefund) === 1;
    },

    clearBillingAccessRole: state => {
      state.allowDiscount = false;
      state.allowPriceOverride = false;
      state.allowRefund = false;
    },
  },
});

export const {
  setBillingAccessRole,
  clearBillingAccessRole,
} = roleAccessSlice.actions;

export default roleAccessSlice.reducer;
