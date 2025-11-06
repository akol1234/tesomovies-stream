import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const Admin = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Redirect to new admin dashboard
    navigate("/admin/dashboard");
  }, [navigate]);

  return null;
};

export default Admin;
