export const getAuthModalUrl = (pathname: string, search = "") => {
  const params = new URLSearchParams(search);
  params.set("auth", "login");
  return `${pathname || "/"}?${params.toString()}`;
};
