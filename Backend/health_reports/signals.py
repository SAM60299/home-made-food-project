from django.db.models.signals import post_delete
from django.dispatch import receiver

from .files import delete_stored_file
from .models import MedicalReport


@receiver(post_delete, sender=MedicalReport)
def delete_report_file(sender, instance, **kwargs):
    if instance.file:
        delete_stored_file(instance.file.storage, instance.file.name)
