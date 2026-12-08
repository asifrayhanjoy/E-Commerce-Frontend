import { isProtected } from "@/store/isProtected";
import { useAuthStore } from "@/store/useAuthStor";
import axiosInstance from "@/utils/axiosinstance";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

// fetch user data from API
const fetchUser = async () => {
  const response = await axiosInstance.get("/api/v1/auth/login-in-user", isProtected);
  return response.data.user;
};

const useUser = () => {
  const { setLoggedIn } = useAuthStore();
  const queryClient = useQueryClient();
  const { data: user, isError, isLoading } = useQuery({
    queryKey: ["user"],
    queryFn: fetchUser,
    staleTime: 1000 * 60 * 5,
    retry: false,
  });

  useEffect(() => {
    if (!isLoading) {
      setLoggedIn(Boolean(user) && !isError);
    }
  }, [user, isError, isLoading, setLoggedIn]);

  useEffect(() => {
    const handleSessionExpired = () => {
      queryClient.setQueryData(["user"], null);
      setLoggedIn(false);
    };
    window.addEventListener("auth:session-expired", handleSessionExpired);
    return () =>
      window.removeEventListener("auth:session-expired", handleSessionExpired);
  }, [queryClient, setLoggedIn]);

  return {
    user: isError ? undefined : (user as any),
    isLoading,
  };
};

export default useUser;
