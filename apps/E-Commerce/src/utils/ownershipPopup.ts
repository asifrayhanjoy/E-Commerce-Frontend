const OWNERSHIP_POPUP_SEEN_KEY = "arj-ownership-popup-seen";

export const wasOwnershipPopupSeen = () => {
  try {
    return window.sessionStorage.getItem(OWNERSHIP_POPUP_SEEN_KEY) === "1";
  } catch (error) {
    console.error("Could not read the ownership promotion session state.", error);
    return false;
  }
};

export const markOwnershipPopupSeen = () => {
  try {
    window.sessionStorage.setItem(OWNERSHIP_POPUP_SEEN_KEY, "1");
  } catch (error) {
    console.error("Could not save the ownership promotion session state.", error);
  }
};
