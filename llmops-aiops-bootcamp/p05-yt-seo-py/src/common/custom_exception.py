import sys

class CustomException(Exception):
    def __init__(self,message:str,error_detail:Exception=None):
        self.error_message=self.get_detailed_error_message(message,error_detail)
        super().__init__(self.error_message)

    @staticmethod
    def get_detailed_error_message(message,error_detail):
        # Use the original error's traceback if we have one, else the one being handled.
        exc_tb = getattr(error_detail, "__traceback__", None) or sys.exc_info()[2]
        if exc_tb is None:
            # Raised outside an "except" block: there is no traceback to read.
            file_name, line_number = "unknown", "unknown"
        else:
            while exc_tb.tb_next:  # walk to the line where the error really happened
                exc_tb = exc_tb.tb_next
            file_name = exc_tb.tb_frame.f_code.co_filename
            line_number = exc_tb.tb_lineno

        return (
            f"{message} | "
            f"Error : {error_detail} | "
            f"File Name : {file_name} | "
            f"Line Number : {line_number}"
        )

    def __str__(self):
        return self.error_message
